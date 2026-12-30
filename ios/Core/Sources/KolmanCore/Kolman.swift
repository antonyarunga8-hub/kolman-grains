import Foundation
import Observation

/// Data plus when it was fetched. `stale` means the phone could not get a newer copy.
public struct Loaded<T> { public let value: T, savedAt: Date, stale: Bool; public func map<U>(_ f: (T) throws -> U) rethrows -> Loaded<U> { Loaded<U>(value: try f(value), savedAt: savedAt, stale: stale) } }
public enum Sent: Equatable { case delivered(String), queued }

/// Everything the app can do, with no screens in it.
/// Public content is kept for offline reading. Customer and staff records are never written to the phone.
/// Unsent enquiries and the session live in the secure store.
@MainActor @Observable public final class Kolman {
    private struct Session: Codable { var token: String, user: User }
    private struct Saved: Codable { let at: Date, body: Data }
    public static let maxFile = 4 * 1024 * 1024

    public private(set) var user: User?
    public private(set) var outbox: [EnquiryDraft]
    public let server: URL
    @ObservationIgnored private var session: Session?
    @ObservationIgnored private let api: API
    @ObservationIgnored private let secure: any Store
    @ObservationIgnored private let cache: any Store
    @ObservationIgnored private var sending: Task<Bool, Never>?
    @ObservationIgnored private var fields: [String: ResourceInfo]?

    public init(server: URL, secure: any Store, cache: any Store, urlSession: URLSession = Kolman.privateSession()) {
        self.server = server; self.secure = secure; self.cache = cache; api = API(base: server, session: urlSession)
        let s = secure.read("session").flatMap { try? JSONDecoder().decode(Session.self, from: $0) }
        session = s; user = s?.user; outbox = secure.read("outbox").flatMap { try? JSONDecoder().decode([EnquiryDraft].self, from: $0) } ?? []
    }
    /// Keeps no cookies and writes no responses to disk.
    public nonisolated static func privateSession() -> URLSession { let c = URLSessionConfiguration.ephemeral; c.httpShouldSetCookies = false; c.urlCache = nil; return URLSession(configuration: c) }

    /* ── Session ───────────────────────────────────────────────────────── */
    private func keep(_ s: Session?) { session = s; user = s?.user; fields = nil; secure.write("session", s.flatMap { try? JSONEncoder().encode($0) }) }
    private nonisolated func body(_ pairs: [String: JSON]) throws -> Data { try JSONEncoder().encode(pairs) }
    private func open<T: Decodable>(_ method: String, _ path: String, _ pairs: [String: JSON]? = nil, as type: T.Type = T.self) async throws -> T { try api.decode(type, try await api.send(method, path, token: session?.token, body: try pairs.map(body))) }
    @discardableResult public func signIn(email: String, password: String) async throws -> User {
        let r: LoginResult = try await open("POST", "/auth/login", ["email": .string(email.trimmingCharacters(in: .whitespaces)), "password": .string(password), "client": .string("mobile")])
        keep(Session(token: r.token, user: r.user)); return r.user
    }
    public func register(name: String, email: String, phone: String) async throws -> String { (try await open("POST", "/auth/register", ["name": .string(name), "email": .string(email), "phone": .string(phone)], as: Message.self)).message }
    public func forgot(email: String) async throws -> String { (try await open("POST", "/auth/forgot", ["email": .string(email)], as: Message.self)).message }
    /// Signs out on this phone even with no connection. The server session then ends by itself.
    public func signOut() async { _ = try? await api.send("POST", "/auth/logout", token: session?.token, body: Data("{}".utf8)); keep(nil) }
    /// Picks up a changed role or a suspended account.
    public func refreshUser() async { guard let old = session?.token else { return }; if let u: User = try? await get("/auth/me"), session?.token == old { keep(Session(token: old, user: u)) } }

    /// A request that needs an account. If the server says the session is over, so does the app.
    private func raw(_ method: String, _ path: String, _ data: Data? = nil, type: String = "application/json") async throws -> Data {
        let token = session?.token
        do { return try await api.send(method, path, token: token, body: data, type: type) } catch let e as APIError { if e.status == 401, session?.token == token { keep(nil) }; throw e }
    }
    private func get<T: Decodable>(_ path: String, plain: Bool = false) async throws -> T { try api.decode(T.self, try await raw("GET", path), plain: plain) }
    @discardableResult private func post<T: Decodable>(_ path: String, _ pairs: [String: JSON] = [:], as type: T.Type = T.self) async throws -> T { try api.decode(type, try await raw("POST", path, try body(pairs))) }

    /* ── Public content, readable offline ──────────────────────────────── */
    public func ranges() async throws -> Loaded<[ProductRange]> { try await cached("/public/ranges", Rows<ProductRange>.self).map(\.rows) }
    public func products() async throws -> Loaded<[Product]> { try await cached("/public/products", Rows<Product>.self).map(\.rows) }
    public func guides() async throws -> Loaded<[Guide]> { try await cached("/public/guides", Rows<Guide>.self).map(\.rows) }
    public func guide(_ slug: String) async throws -> Loaded<Guide> { try await cached("/public/guides/\(slug)", Guide.self) }
    /// Stores every guide so that they can be read in a place with no signal.
    public func saveGuides() async throws -> Int {
        let list = try await guides(); if list.stale { throw APIError(0, "Connect to the internet to save the guides.") }
        for g in list.value { let copy = try await guide(g.slug); if copy.stale { throw APIError(0, "The connection dropped. Try again to save the rest.") } }
        return list.value.count
    }
    private func cached<T: Decodable>(_ path: String, _ type: T.Type) async throws -> Loaded<T> {
        do {
            let data = try await api.send("GET", path, token: nil); let value = try api.decode(type, data); let now = Date()
            cache.write(path, try? JSONEncoder().encode(Saved(at: now, body: data))); return Loaded(value: value, savedAt: now, stale: false)
        } catch let e as APIError {
            // A copy is better than nothing when the phone is offline or the service is down, but not when the item is gone.
            guard !(400..<500).contains(e.status), let old = cache.read(path).flatMap({ try? JSONDecoder().decode(Saved.self, from: $0) }), let value = try? api.decode(type, old.body) else { throw e }
            return Loaded(value: value, savedAt: old.at, stale: true)
        }
    }

    /* ── Enquiries, written with or without a signal ───────────────────── */
    private func saveOutbox(_ list: [EnquiryDraft]) { outbox = list; secure.write("outbox", list.isEmpty ? nil : try? JSONEncoder().encode(list)) }
    private func deliver(_ d: EnquiryDraft) async throws -> String { try api.decode(Created.self, try await api.send("POST", "/public/enquiries", token: session?.token, body: try API.encoder.encode(d))).reference }
    public func send(_ d: EnquiryDraft) async throws -> Sent {
        do { return .delivered(try await deliver(d)) } catch let e as APIError {
            if !e.offline && e.status < 500 { throw e }                     // the server refused it: the person must fix it
            saveOutbox(outbox.filter { $0.id != d.id } + [d]); return .queued
        }
    }
    /// Returns true when nothing is left to send. A refused enquiry stays, so nothing is lost without the person knowing.
    @discardableResult public func flush() async -> Bool {
        if let sending { return await sending.value }
        let work = Task { () -> Bool in
            for d in outbox { do { _ = try await deliver(d); discard(d.id) } catch let e as APIError { if e.offline || e.status >= 500 || e.status == 429 { return false } } catch { return false } }
            return outbox.isEmpty
        }
        sending = work; defer { sending = nil }; return await work.value
    }
    public func discard(_ id: String) { saveOutbox(outbox.filter { $0.id != id }) }

    /* ── Customer ──────────────────────────────────────────────────────── */
    public func summary() async throws -> Summary { try await get("/me/summary") }
    public func quotations() async throws -> [Quotation] { (try await get("/me/quotations") as Rows<Quotation>).rows }
    public func quotation(_ id: Int) async throws -> Quotation { try await get("/me/quotations/\(id)") }
    public func decide(_ id: Int, accept: Bool) async throws { try await post("/me/quotations/\(id)/decision", ["decision": .string(accept ? "accepted" : "rejected")], as: Anything.self) }
    public func quotationPDF(_ id: Int) async throws -> Data { try await raw("GET", "/me/quotations/\(id)/pdf") }
    public func orders() async throws -> [Order] { (try await get("/me/orders") as Rows<Order>).rows }
    public func order(_ id: Int) async throws -> Order { try await get("/me/orders/\(id)") }
    public func enquiries() async throws -> [Enquiry] { (try await get("/me/enquiries") as Rows<Enquiry>).rows }
    public func tickets() async throws -> [Ticket] { (try await get("/me/tickets") as Rows<Ticket>).rows }
    public func ticket(_ id: Int) async throws -> Ticket { try await get("/me/tickets/\(id)") }
    public func openTicket(subject: String, category: String, description: String) async throws -> Ticket { try await post("/me/tickets", ["subject": .string(subject), "category": .string(category), "description": .string(description)]) }
    public func reply(_ ticket: Int, _ text: String) async throws { try await post("/me/tickets/\(ticket)/messages", ["body": .string(text)], as: Anything.self) }
    public func attach(_ ticket: Int, name: String, _ bytes: Data) async throws { if bytes.count > Self.maxFile { throw APIError(413, "This file is over 4 MB. Choose a smaller one.") }; let f = API.upload(name: name, bytes); _ = try await raw("POST", "/me/tickets/\(ticket)/files", f.body, type: f.type) }
    public func documents() async throws -> [Document] { (try await get("/me/documents") as Rows<Document>).rows }
    public func document(_ id: Int) async throws -> Data { try await raw("GET", "/me/documents/\(id)") }
    public func profile() async throws -> Profile { try await get("/me/profile") }
    public func save(_ p: Profile) async throws -> Profile { try api.decode(Profile.self, try await raw("PATCH", "/me/profile", try body(["name": .string(p.name), "phone": .string(p.phone ?? ""), "country": .string(p.country ?? ""), "region": .string(p.region ?? ""), "marketing_consent": .bool(p.marketingConsent)]))) }

    /* ── Any account ───────────────────────────────────────────────────── */
    public func notices() async throws -> Notices { try await get("/notifications") }
    public func markRead() async throws { try await post("/notifications/read", as: Anything.self) }
    public func changePassword(current: String, new: String) async throws -> String { (try await post("/auth/change-password", ["current": .string(current), "password": .string(new)], as: Message.self)).message }
    public func devices() async throws -> [Device] { (try await get("/auth/sessions") as Rows<Device>).rows }
    public func signOutDevice(_ id: Int) async throws { _ = try await raw("DELETE", "/auth/sessions/\(id)") }

    /* ── Staff. The server decides what each role may see or do. ───────── */
    public func dashboard() async throws -> Dashboard { try await get("/dashboard") }
    public func resources() async throws -> [String: ResourceInfo] {
        if let fields { return fields }
        struct Meta: Decodable { let resources: [String: ResourceInfo] }
        let m: Meta = try await get("/meta", plain: true); fields = m.resources; return m.resources
    }
    public func records(_ key: String, search: String = "", filter: [String: String] = [:], page: Int = 1) async throws -> (rows: [Record], total: Int) {
        var c = URLComponents(); c.queryItems = (filter.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } + [URLQueryItem(name: "q", value: search), URLQueryItem(name: "page", value: "\(page)"), URLQueryItem(name: "size", value: "30")]).filter { !($0.value ?? "").isEmpty }
        // A plus sign means a space to the server, so a real one must be escaped.
        let q = (c.percentEncodedQuery ?? "").replacingOccurrences(of: "+", with: "%2B"); let r: Rows<Record> = try await get("/\(key)?\(q)", plain: true); return (r.rows, r.total ?? r.rows.count)
    }
    public func record(_ key: String, _ id: Int) async throws -> Record { try await get("/\(key)/\(id)", plain: true) }
    public nonisolated func actions(_ r: Record) -> [RecordAction] { r.values["_actions"].flatMap { try? JSONDecoder().decode([RecordAction].self, from: try JSONEncoder().encode($0)) } ?? [] }
    public func act(_ key: String, _ id: Int, _ action: String, _ values: [String: String]) async throws { try await post("/\(key)/\(id)/actions/\(action)", values.mapValues(JSON.string), as: Anything.self) }
    public func update(_ key: String, _ id: Int, _ values: [String: JSON]) async throws { _ = try await raw("PATCH", "/\(key)/\(id)", try body(values)) }
    public func notes(_ key: String, _ id: Int) async throws -> [Record] { (try await get("/notes?entity=\(key)&entity_id=\(id)&size=50", plain: true) as Rows<Record>).rows }
    public func addNote(_ key: String, _ id: Int, _ text: String) async throws { try await post("/notes", ["entity": .string(key), "entity_id": .number(Double(id)), "body": .string(text)], as: Anything.self) }
    public func conversation(_ ticket: Int) async throws -> [Record] { (try await get("/ticket_messages?ticket_id=\(ticket)&size=100", plain: true) as Rows<Record>).rows }
    public func answer(_ ticket: Int, _ text: String, isInternal: Bool) async throws { try await post("/ticket_messages", ["ticket_id": .number(Double(ticket)), "body": .string(text), "is_internal": .bool(isInternal)], as: Anything.self) }
}

import XCTest
@testable import KolmanCore

final class MemoryStore: Store, @unchecked Sendable { var map: [String: Data] = [:]; func read(_ key: String) -> Data? { map[key] }; func write(_ key: String, _ value: Data?) { map[key] = value } }

/// Answers requests from a script, in place of the network.
final class Stub: URLProtocol {
    nonisolated(unsafe) static var answer: (URLRequest) -> (Int, String)? = { _ in (200, "{}") }
    nonisolated(unsafe) static var seen: [(path: String, auth: String?, body: String)] = []
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        var body = Data(); if let s = request.httpBodyStream { s.open(); var b = [UInt8](repeating: 0, count: 4096); while case let n = s.read(&b, maxLength: 4096), n > 0 { body.append(contentsOf: b[0..<n]) }; s.close() }
        let path = request.url!.absoluteString.replacingOccurrences(of: "https://test.invalid/api/v1", with: ""); Self.seen.append((path, request.value(forHTTPHeaderField: "Authorization"), String(decoding: body, as: UTF8.self)))
        guard let (status, text) = Self.answer(request) else { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)); return }
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!, cacheStoragePolicy: .notAllowed); client?.urlProtocol(self, didLoad: Data(text.utf8)); client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

@MainActor final class KolmanTests: XCTestCase {
    private let secure = MemoryStore(), cache = MemoryStore()
    private let user = #"{"id":2,"name":"Test","email":"t@test.invalid","role":"customer","customer_id":1,"permissions":[],"something_new":1}"#
    override func setUp() async throws { Stub.seen = []; Stub.answer = { _ in (200, "{}") } }
    private func app() -> Kolman { let c = URLSessionConfiguration.ephemeral; c.protocolClasses = [Stub.self]; return Kolman(server: URL(string: "https://test.invalid")!, secure: secure, cache: cache, urlSession: URLSession(configuration: c)) }
    private func refused(_ status: Int, _ block: () async throws -> Void) async -> APIError? { do { try await block(); XCTFail("expected \(status)"); return nil } catch { let e = error as? APIError; XCTAssertEqual(e?.status, status); return e } }
    private var draft: EnquiryDraft { var d = EnquiryDraft(); d.name = "Test"; d.email = "t@test.invalid"; d.message = "Hello"; return d }

    func testSessionIsKeptSentRestoredAndEndedBy401() async throws {
        let u = user; Stub.answer = { $0.url!.path.hasSuffix("login") ? (200, #"{"token":"abc","user":\#(u)}"#) : (200, #"{"enquiries":1,"quotations_waiting":2,"open_orders":0,"open_tickets":0}"#) }
        let k = app(); try await k.signIn(email: " t@test.invalid ", password: "pw"); XCTAssertNil(Stub.seen[0].auth); XCTAssertTrue(Stub.seen[0].body.contains(#""client":"mobile""#))
        let s = try await k.summary(); XCTAssertEqual(s.quotationsWaiting, 2); XCTAssertEqual(Stub.seen[1].auth, "Bearer abc")
        let again = app(); XCTAssertEqual(again.user?.customerId, 1); Stub.answer = { _ in (401, #"{"error":{"message":"Please sign in."}}"#) }
        _ = await refused(401) { _ = try await again.summary() }; XCTAssertNil(again.user); XCTAssertNil(secure.map["session"])
    }
    func testSigningOutWorksOffline() async throws { let u = user; Stub.answer = { _ in (200, #"{"token":"abc","user":\#(u)}"#) }; let k = app(); try await k.signIn(email: "a", password: "b"); Stub.answer = { _ in nil }; await k.signOut(); XCTAssertNil(k.user); XCTAssertTrue(secure.map.isEmpty) }
    func testFieldErrorsReachTheForm() async { Stub.answer = { _ in (422, #"{"error":{"message":"Check","fields":{"marketing_consent":"Bad"}}}"#) }; let e = await refused(422) { _ = try await self.app().register(name: "n", email: "x", phone: "") }; XCTAssertEqual(e?.fields["marketing_consent"], "Bad") }
    func testGuidesStayReadableOfflineAndAreNotKeptOnceRemoved() async throws {
        Stub.answer = { _ in (200, #"{"rows":[{"slug":"a","title":"A","summary":"s"}]}"#) }; let k = app(); let fresh = try await k.guides(); XCTAssertFalse(fresh.stale)
        Stub.answer = { _ in nil }; let old = try await k.guides(); XCTAssertTrue(old.stale); XCTAssertEqual(old.value.first?.title, "A"); _ = await refused(0) { _ = try await k.guide("never-opened") }
        Stub.answer = { _ in (404, "{}") }; _ = await refused(404) { _ = try await k.guides() }
    }
    func testOfflineEnquiryWaitsSurvivesRestartAndIsSentOnce() async throws {
        Stub.answer = { _ in nil }; let d = draft; let k = app(); let first = try await k.send(d); let second = try await k.send(d); XCTAssertEqual(first, .queued); XCTAssertEqual(second, .queued); XCTAssertEqual(k.outbox.count, 1); let failed = await k.flush(); XCTAssertFalse(failed)
        let again = app(); XCTAssertEqual(again.outbox, [d]); Stub.seen = []; Stub.answer = { _ in (201, #"{"reference":"ENQ-1"}"#) }
        async let a = again.flush(); async let b = again.flush(); let both = await (a, b); XCTAssertTrue(both.0 && both.1); XCTAssertEqual(Stub.seen.count, 1); XCTAssertTrue(Stub.seen[0].body.contains(d.clientId)); XCTAssertTrue(Stub.seen[0].body.contains("client_id")); XCTAssertNil(secure.map["outbox"])
    }
    func testRefusedEnquiryIsReportedNotQueued() async { Stub.answer = { _ in (422, "{}") }; let k = app(); let d = draft; _ = await refused(422) { _ = try await k.send(d) }; XCTAssertTrue(k.outbox.isEmpty) }
    func testStaffRecordsKeepServerNames() async throws { Stub.answer = { _ in (200, #"{"rows":[{"id":5,"stage_id_label":"New enquiry","total":1234.5,"_actions":[{"name":"convert","label":"Make customer","fields":[],"confirm":null}]}],"total":1}"#) }; let k = app(); let r = try await k.records("leads", search: "a&b+c"); XCTAssertEqual(r.rows[0].text("stage_id_label"), "New enquiry"); XCTAssertEqual(r.rows[0].id, 5); XCTAssertEqual(k.actions(r.rows[0]).first?.name, "convert"); XCTAssertTrue(Stub.seen[0].path.contains("q=a%26b%2Bc")) }
    func testLargeFilesAreStoppedBeforeSending() async { let k = app(); _ = await refused(413) { try await k.attach(1, name: "x", Data(count: Kolman.maxFile + 1)) }; XCTAssertTrue(Stub.seen.isEmpty) }
    func testText() {
        XCTAssertEqual(Show.money(1234.5, "KES"), "KES 1,234.50"); XCTAssertEqual(Show.day("2027-01-18"), "18 Jan 2027"); XCTAssertEqual(Show.day("2026-12-29T21:07:00+00:00", zone: TimeZone(identifier: "Africa/Nairobi")!), "30 Dec 2026"); XCTAssertEqual(Show.time("2026-12-29T18:22:47.94+00:00", zone: TimeZone(identifier: "Africa/Nairobi")!), "29 Dec 2026, 21:22")
        XCTAssertEqual(Show.words("pending_approval"), "Pending approval"); XCTAssertEqual(Show.label("next_follow_up_on"), "Next follow-up"); XCTAssertEqual(Show.size(70), "1 KB"); XCTAssertEqual(Set(EnquiryDraft().problems.keys), ["name", "email", "message"]); XCTAssertTrue(draft.problems.isEmpty)
    }
}

/// The client against the real platform server with TEST DATA: node platform/test/mobile.mjs --ios
@MainActor final class LiveTests: XCTestCase {
    func testCustomerAndStaff() async throws {
        let env = ProcessInfo.processInfo.environment; guard let url = env["KG_TEST_URL"].flatMap(URL.init(string:)), let password = env["KG_TEST_PASSWORD"] else { throw XCTSkip("Needs a test server") }
        let k = Kolman(server: url, secure: MemoryStore(), cache: MemoryStore()); let ranges = try await k.ranges(); XCTAssertEqual(ranges.value.count, 4); let saved = try await k.saveGuides(); XCTAssertEqual(saved, 10)
        try await k.signIn(email: "test.customer@test.invalid", password: password); let q = try await k.quotations(); let waiting = try XCTUnwrap(q.first { $0.status == "sent" }); try await k.decide(waiting.id, accept: true); let after = try await k.quotation(waiting.id); XCTAssertEqual(after.status, "accepted")
        let t = try await k.openTicket(subject: "TEST", category: "other", description: "TEST DATA"); try await k.reply(t.id, "TEST"); let full = try await k.ticket(t.id); XCTAssertEqual(full.messages?.count, 1); _ = try await k.orders(); _ = try await k.documents(); _ = try await k.profile(); _ = try await k.notices(); _ = try await k.devices(); _ = try await k.enquiries()
        do { _ = try await k.dashboard(); XCTFail("a customer reached the staff dashboard") } catch let e as APIError { XCTAssertEqual(e.status, 403) }
        await k.signOut(); try await k.signIn(email: "test.admin@test.invalid", password: password); _ = try await k.dashboard(); for key in try await k.resources().keys { if let r = try await k.records(key).rows.first, r.id > 0 { _ = k.actions(try await k.record(key, r.id)) } }
    }
}

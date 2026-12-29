import Foundation

/* The API contract, the same as the Android app's. Keys arrive in snake_case and are converted by the decoder. */

public struct User: Codable, Equatable, Sendable {
    public let id: Int, name: String, email: String, role: String, roleName: String?, permissions: [String]?, customerId: Int?
    public var isCustomer: Bool { role == "customer" }
    /// Decides only what to show. The server checks every request again.
    public func can(_ permission: String) -> Bool { (permissions ?? []).contains { $0 == "*" || $0 == permission } }
}
struct LoginResult: Decodable { let token: String, user: User }
public struct Rows<T: Decodable>: Decodable { public let rows: [T]; public let total: Int? }
struct Message: Decodable { let message: String }
struct Created: Decodable { let reference: String }
struct Anything: Decodable {}

public struct Picture: Codable, Hashable, Sendable { public let url: String, alt: String? }
public struct Fact: Codable, Hashable, Sendable { public let name: String, value: String, unit: String? }
public struct RangeItem: Codable, Identifiable, Hashable, Sendable { public let id: String, name: String, summary: String, image: Picture?, caption: String?, facts: [Fact] }
public struct ProductRange: Codable, Identifiable, Hashable, Sendable { public let slug: String, title: String, summary: String, interest: String, image: Picture?, items: [RangeItem]; public var id: String { slug } }
public struct ProductFile: Codable, Identifiable, Hashable, Sendable { public let id: Int, name: String, mime: String, alt: String?, url: String }
public struct Product: Codable, Identifiable, Hashable, Sendable {
    public let id: Int, slug: String, name: String, category: String, summary: String?, description: String?, availability: String?, leadTime: String?, warranty: String?, countryOfOrigin: String?, price: Double?, currency: String?, specifications: [Fact], files: [ProductFile]
}
public struct Block: Codable, Hashable, Sendable { public let type: String, text: String?, header: Bool?, rows: [[String]]? }
public struct Source: Codable, Hashable, Sendable { public let title: String, url: String? }
public struct Guide: Codable, Identifiable, Hashable, Sendable { public let slug: String, title: String, summary: String, label: String?, image: Picture?, blocks: [Block]?, sources: [Source]?; public var id: String { slug } }

public struct Summary: Decodable, Sendable { public let enquiries: Int, quotationsWaiting: Int, openOrders: Int, openTickets: Int }
public struct Enquiry: Decodable, Identifiable, Sendable { public let id: Int, reference: String, subject: String?, interest: String?, message: String, status: String, createdAt: String }
public struct Line: Decodable, Hashable, Sendable { public let description: String, quantity: Double, unit: String?, unitPrice: Double }
public struct Quotation: Decodable, Identifiable, Sendable { public let id: Int, reference: String, revision: Int, currency: String, status: String, total: Double, subtotal: Double, discountPct: Double, taxLabel: String?, taxPct: Double, validUntil: String?, terms: String?, items: [Line]? }
public struct Shipment: Decodable, Hashable, Sendable { public let status: String, carrier: String?, trackingReference: String?, dispatchedOn: String?, deliveredOn: String? }
public struct Order: Decodable, Identifiable, Sendable { public let id: Int, reference: String, currency: String, total: Double, status: String, expectedOn: String?, createdAt: String, deliveryAddress: String?, items: [Line]?, shipments: [Shipment]? }
public struct TicketMessage: Decodable, Identifiable, Sendable { public let id: Int, body: String, mine: Bool?, createdAt: String }
public struct Attachment: Decodable, Identifiable, Sendable { public let id: Int, name: String, size: Int }
public struct Ticket: Decodable, Identifiable, Sendable { public let id: Int, reference: String, subject: String, description: String, category: String, status: String, resolution: String?, createdAt: String, updatedAt: String, messages: [TicketMessage]?, files: [Attachment]? }
public struct Document: Decodable, Identifiable, Sendable { public let id: Int, name: String, mime: String, size: Int, category: String, createdAt: String }
public struct Profile: Codable, Equatable, Sendable {
    public var name: String, email: String?, phone: String?, country: String?, region: String?, marketingConsent: Bool
}
public struct Device: Decodable, Identifiable, Sendable { public let id: Int, kind: String, lastSeenAt: String, current: Bool }
public struct Notice: Decodable, Identifiable, Sendable { public let id: Int, title: String, body: String?, link: String?, readAt: String?, createdAt: String }
public struct Notices: Decodable, Sendable { public let unread: Int, rows: [Notice] }

/* Staff */
public struct Card: Decodable, Hashable, Sendable { public let label: String, link: String, value: Int }
public struct WorkItem: Decodable, Identifiable, Sendable { public let id: Int, title: String, dueOn: String?, priority: String }
public struct FollowUp: Decodable, Identifiable, Sendable { public let id: Int, title: String, reference: String, nextFollowUpOn: String }
public struct Approval: Decodable, Hashable, Sendable { public let label: String, title: String, link: String }
public struct Dashboard: Decodable, Sendable { public let cards: [Card], work: [WorkItem], approvals: [Approval], followUps: [FollowUp]? }
public struct FieldInfo: Decodable, Sendable { public let name: String, type: String, ref: String?, readonly: Bool? }
public struct ResourceInfo: Decodable, Sendable { public let label: String, one: String, title: String, searchable: Bool, fields: [FieldInfo], notes: Bool, edit: Bool }
public struct ActionField: Decodable, Hashable, Sendable { public let name: String, label: String, type: String?, required: Bool?, options: [String]? }
public struct RecordAction: Decodable, Identifiable, Hashable, Sendable { public let name: String, label: String, fields: [ActionField], confirm: String?; public var id: String { name } }

/// Any JSON value. Staff records are shown from the server's own field list, so they stay untyped here.
public enum JSON: Codable, Hashable, Sendable {
    case null, bool(Bool), number(Double), string(String), array([JSON]), object([String: JSON])
    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null } else if let v = try? c.decode(Bool.self) { self = .bool(v) } else if let v = try? c.decode(Double.self) { self = .number(v) } else if let v = try? c.decode(String.self) { self = .string(v) } else if let v = try? c.decode([JSON].self) { self = .array(v) } else { self = .object(try c.decode([String: JSON].self)) }
    }
    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self { case .null: try c.encodeNil(); case .bool(let v): try c.encode(v); case .number(let v): if v.rounded() == v, abs(v) < 1e15 { try c.encode(Int(v)) } else { try c.encode(v) }; case .string(let v): try c.encode(v); case .array(let v): try c.encode(v); case .object(let v): try c.encode(v) }
    }
    public var text: String? {
        switch self { case .null, .object: return nil; case .bool(let v): return v ? "true" : "false"; case .number(let v): return v.rounded() == v && abs(v) < 1e15 ? String(Int(v)) : String(v); case .string(let v): return v; case .array(let v): return v.compactMap(\.text).joined(separator: ", ") }
    }
}
/// One staff record. Its keys keep the server's spelling, because the field list uses the same names.
public struct Record: Decodable, Identifiable, Sendable {
    public let values: [String: JSON]
    public init(from decoder: Decoder) throws { values = try decoder.singleValueContainer().decode([String: JSON].self) }
    public func text(_ key: String) -> String? { values[key]?.text }
    public var id: Int { Int(text("id") ?? "") ?? 0 }
}

/// An enquiry as written on the phone. `clientId` makes sending it twice harmless.
public struct EnquiryDraft: Codable, Identifiable, Equatable, Sendable {
    public var clientId = UUID().uuidString.lowercased(), name = "", email = "", phone = "", organisationType = "", country = "", subject = "", interest = "", message = ""
    public var id: String { clientId }
    public init() {}
    public var problems: [String: String] {
        var p: [String: String] = [:]
        if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { p["name"] = "Enter your name." }
        if email.range(of: #"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"#, options: .regularExpression) == nil { p["email"] = "Enter an email address in the format name@example.com." }
        if message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { p["message"] = "Tell us what you need." } else if message.count > 4000 { p["message"] = "Use at most 4,000 characters." }
        if phone.count > 30 { p["phone"] = "Use at most 30 characters." }
        return p
    }
}
public enum Lists {
    public static let subjects = ["General enquiry", "Request a quote", "Request a demo", "Request a data sheet", "Technical advice", "Partnership"]
    public static let interests = ["Grain storage", "Grain monitoring", "Grain analysers", "Grain drying", "Complete system", "Partnership or programme", "Not sure yet"]
    public static let organisations = ["Smallholder farmer", "Commercial farm", "Farmers’ cooperative", "Grain trader or aggregator", "Miller or processor", "NGO or development organisation", "Government agency", "Research institution", "Other"]
    public static let ticketCategories = ["product_question", "fault", "delivery", "installation", "training", "billing", "other"]
}

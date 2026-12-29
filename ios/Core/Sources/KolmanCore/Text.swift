import Foundation

public enum Show {
    private static let uk = Locale(identifier: "en_GB")
    public static func money(_ amount: Double, _ currency: String) -> String { "\(currency) \(amount.formatted(.number.precision(.fractionLength(2)).locale(uk)))" }
    public static func number(_ n: Double) -> String { n.formatted(.number.precision(.fractionLength(0...3)).locale(uk)) }
    /// Accepts a plain date, or a moment, which is shown as the day it was where the reader is.
    public static func day(_ s: String?, zone: TimeZone = .current) -> String {
        guard let s else { return "" }; if s.count > 10, let d = parse(s) { return format("d MMM yyyy", zone).string(from: d) }; let p = s.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, let d = calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) else { return s }
        return format("d MMM yyyy", calendar.timeZone).string(from: d)
    }
    public static func time(_ s: String?, zone: TimeZone = .current) -> String { guard let s else { return "" }; guard let d = parse(s) else { return s }; return format("d MMM yyyy, HH:mm", zone).string(from: d) }
    public static func size(_ bytes: Int) -> String { bytes < 1_048_576 ? "\(max(1, bytes / 1024)) KB" : "\(number((Double(bytes) / 104_857.6).rounded() / 10)) MB" }
    /// pending_approval becomes "Pending approval".
    public static func words(_ s: String) -> String { let t = s.replacingOccurrences(of: "_", with: " "); return t.prefix(1).uppercased() + t.dropFirst() }
    public static func label(_ field: String) -> String { var f = field; for end in ["_id", "_on"] where f.hasSuffix(end) { f = String(f.dropLast(3)); break }; return words(f).replacingOccurrences(of: "Next follow up", with: "Next follow-up") }

    private static var calendar: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "UTC")!; return c }
    private static func format(_ f: String, _ zone: TimeZone) -> DateFormatter { let d = DateFormatter(); d.locale = uk; d.calendar = Calendar(identifier: .gregorian); d.timeZone = zone; d.dateFormat = f; return d }
    /// The database gives between none and six decimals of a second, which the system parser does not accept.
    private static func parse(_ s: String) -> Date? { ISO8601DateFormatter().date(from: s.replacingOccurrences(of: #"\.\d+"#, with: "", options: .regularExpression)) }
}

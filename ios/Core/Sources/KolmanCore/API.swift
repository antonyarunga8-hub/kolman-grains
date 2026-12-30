import Foundation

/// Something the person can be told. Status 0 means the server could not be reached.
public struct APIError: LocalizedError, Equatable, Sendable {
    public let status: Int, message: String, fields: [String: String]
    public init(_ status: Int, _ message: String, fields: [String: String] = [:]) { self.status = status; self.message = message; self.fields = fields }
    public var errorDescription: String? { message }
    public var offline: Bool { status == 0 }
}

struct API: Sendable {
    let base: URL, session: URLSession
    static let decoder: JSONDecoder = { let d = JSONDecoder(); d.keyDecodingStrategy = .convertFromSnakeCase; return d }()
    /// For staff records, whose keys must keep the server's spelling. Dictionary keys are otherwise converted too.
    static let plainDecoder = JSONDecoder()
    static let encoder: JSONEncoder = { let e = JSONEncoder(); e.keyEncodingStrategy = .convertToSnakeCase; return e }()

    func decode<T: Decodable>(_ type: T.Type, _ data: Data, plain: Bool = false) throws -> T {
        do { return try (plain ? Self.plainDecoder : Self.decoder).decode(type, from: data) } catch { throw APIError(500, "The server sent an answer this app does not understand. Check for an app update.") }
    }
    func send(_ method: String, _ path: String, token: String?, body: Data? = nil, type: String = "application/json") async throws -> Data {
        guard let url = URL(string: base.absoluteString + "/api/v1" + path) else { throw APIError(404, "Not found.") }
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        r.httpMethod = method; r.httpBody = body; r.setValue("application/json", forHTTPHeaderField: "Accept"); r.setValue("1", forHTTPHeaderField: "X-KG-Request")
        if body != nil { r.setValue(type, forHTTPHeaderField: "Content-Type") }
        if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        let data: Data, response: URLResponse
        do { (data, response) = try await session.data(for: r) } catch is CancellationError { throw CancellationError() } catch let e as URLError where e.code == .cancelled { throw CancellationError() } catch { throw APIError(0, "We cannot reach Kolman Grains. Check your connection and try again.") }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            struct Failure: Decodable { struct Detail: Decodable { let message: String?, fields: [String: String]? }; let error: Detail? }
            let detail = (try? Self.plainDecoder.decode(Failure.self, from: data))?.error
            throw APIError(status, detail?.message ?? (status == 503 || status == 404 ? "This service is not available yet. Please try again later." : "Something went wrong on our side. Please try again."), fields: detail?.fields ?? [:])
        }
        return data
    }
    static func upload(name: String, _ bytes: Data) -> (body: Data, type: String) {
        let boundary = "kolman-\(UUID().uuidString)"; let safe = name.replacingOccurrences(of: "\"", with: "_").components(separatedBy: .newlines).joined(separator: " ")
        var d = Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"\(safe)\"\r\nContent-Type: application/octet-stream\r\n\r\n".utf8); d.append(bytes); d.append(Data("\r\n--\(boundary)--\r\n".utf8))
        return (d, "multipart/form-data; boundary=\(boundary)")
    }
}

import Foundation
import Security

/// Small storage. The app gives one that is protected and one that is not.
public protocol Store: Sendable { func read(_ key: String) -> Data?; func write(_ key: String, _ value: Data?) }

/// The Keychain. Items stay on this device, are left out of backups to other devices, and are readable only after the first unlock.
public struct KeychainStore: Store {
    private let service: String
    public init(service: String) { self.service = service }
    private func query(_ key: String) -> [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: key, kSecUseDataProtectionKeychain as String: true] }
    public func read(_ key: String) -> Data? {
        var q = query(key); q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?; return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
    public func write(_ key: String, _ value: Data?) {
        guard let value else { SecItemDelete(query(key) as CFDictionary); return }
        let set: [String: Any] = [kSecValueData as String: value, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        if SecItemUpdate(query(key) as CFDictionary, set as CFDictionary) == errSecItemNotFound { SecItemAdd(query(key).merging(set) { $1 } as CFDictionary, nil) }
    }
}
/// Public website content only.
public struct FileStore: Store {
    private let folder: URL
    public init(folder: URL) { self.folder = folder; try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }
    private func url(_ key: String) -> URL { folder.appendingPathComponent(Data(key.utf8).base64EncodedString().replacingOccurrences(of: "/", with: "_")) }
    public func read(_ key: String) -> Data? { try? Data(contentsOf: url(key)) }
    public func write(_ key: String, _ value: Data?) { if let value { try? value.write(to: url(key), options: .atomic) } else { try? FileManager.default.removeItem(at: url(key)) } }
}

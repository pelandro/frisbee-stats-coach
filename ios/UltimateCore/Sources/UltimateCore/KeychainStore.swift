#if canImport(Security)
import Foundation
import Security

/// Le sessioni di accesso nel Portachiavi di iOS: cifrate, leggibili solo dopo il primo sblocco,
/// e mai copiate su un altro dispositivo con i backup.
public final class KeychainStore: KeyValueStore {
    private let service: String

    public init(service: String = "it.ultimatestats.session") { self.service = service }

    private func query(_ key: String? = nil) -> [String: Any] {
        var q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service]
        if let key { q[kSecAttrAccount as String] = key }
        return q
    }

    public func value(forKey key: String) -> String? {
        var q = query(key)
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    @discardableResult
    public func set(_ value: String, forKey key: String) -> Bool {
        let attributes: [String: Any] = [kSecValueData as String: Data(value.utf8),
                                         kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        let status = SecItemUpdate(query(key) as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            return SecItemAdd(query(key).merging(attributes) { _, new in new } as CFDictionary, nil) == errSecSuccess
        }
        return status == errSecSuccess
    }

    public func remove(_ key: String) { SecItemDelete(query(key) as CFDictionary) }

    public func keys() -> [String] {
        var q = query()
        q[kSecReturnAttributes as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitAll
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let items = out as? [[String: Any]] else { return [] }
        return items.compactMap { $0[kSecAttrAccount as String] as? String }
    }

    /// Il Portachiavi sopravvive alla disinstallazione: alla prima apertura di una nuova installazione si svuota.
    public func removeAll() { SecItemDelete(query() as CFDictionary) }
}
#endif

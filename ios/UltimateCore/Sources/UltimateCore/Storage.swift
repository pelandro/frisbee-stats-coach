import Foundation

/// Il «localStorage» del motore. Il contratto è quello del browser: chiavi e valori di testo,
/// `set` dice se la scrittura è riuscita davvero (il motore, in caso contrario, avvisa l'utente e ritenta).
public protocol KeyValueStore: AnyObject {
    func value(forKey key: String) -> String?
    func set(_ value: String, forKey key: String) -> Bool
    func remove(_ key: String)
    func keys() -> [String]
}

public final class MemoryStore: KeyValueStore {
    private var values: [String: String] = [:]
    /// Solo per le prove: simula lo spazio esaurito.
    public var failWrites = false
    public init(_ initial: [String: String] = [:]) { values = initial }
    public func value(forKey key: String) -> String? { values[key] }
    public func set(_ value: String, forKey key: String) -> Bool { if failWrites { return false }; values[key] = value; return true }
    public func remove(_ key: String) { values[key] = nil }
    public func keys() -> [String] { values.keys.sorted() }
}

/// Un file dei dati c'è ma il sistema non lo lascia leggere (telefono mai sbloccato dopo l'accensione, errore del disco).
public struct UnreadableFile: LocalizedError, CustomStringConvertible {
    public let name: String
    public var description: String { "Il file «\(name)» non si può leggere adesso. Sblocca il dispositivo e riprova." }
    public var errorDescription: String? { description }
}

/// Un file per chiave, scritto in modo atomico (o tutto o niente: una chiusura a metà scrittura lascia il file di prima).
/// Su iOS i file restano cifrati finché il telefono non è stato sbloccato almeno una volta dopo l'accensione.
public final class FileStore: KeyValueStore {
    private let directory: URL
    private var cache: [String: String] = [:]

    public init(directory: URL) throws {
        self.directory = directory
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        // Un file che esiste ma non si legge NON deve sembrare assente: il motore partirebbe vuoto e, al primo salvataggio, lo coprirebbe.
        for name in try FileManager.default.contentsOfDirectory(atPath: directory.path) {
            guard let key = Self.key(forFileName: name), Self.cached(key) else { continue }
            guard let data = try? Data(contentsOf: directory.appendingPathComponent(name)) else { throw UnreadableFile(name: name) }
            cache[key] = String(decoding: data, as: UTF8.self)
        }
    }

    /// Il nome del file è la chiave con i soli caratteri sicuri; gli altri diventano «%XX» (reversibile, niente percorsi).
    static func fileName(for key: String) -> String {
        var out = ""
        for byte in key.utf8 {
            let c = Character(UnicodeScalar(byte))
            if byte < 128, c.isLetter || c.isNumber || c == "-" || c == "_" { out.append(c) }
            else { out += String(format: "%%%02X", byte) }
        }
        return out + ".txt"
    }
    static func key(forFileName name: String) -> String? {
        guard name.hasSuffix(".txt") else { return nil }
        return String(name.dropLast(4)).removingPercentEncoding
    }
    /// Le copie automatiche (`idb.…`) possono essere grandi e si leggono di rado: non restano in memoria.
    private static func cached(_ key: String) -> Bool { !key.hasPrefix("idb.") }
    private func url(_ key: String) -> URL { directory.appendingPathComponent(Self.fileName(for: key)) }

    public func value(forKey key: String) -> String? {
        if let v = cache[key] { return v }
        guard let data = try? Data(contentsOf: url(key)) else { return nil }
        // un file non leggibile come UTF-8 NON deve sembrare assente: il motore lo riconosce come rovinato e non lo sovrascrive
        let v = String(decoding: data, as: UTF8.self)
        if Self.cached(key) { cache[key] = v }
        return v
    }

    public func set(_ value: String, forKey key: String) -> Bool {
        do {
            var options: Data.WritingOptions = [.atomic]
            #if os(iOS)
            options.insert(.completeFileProtectionUntilFirstUserAuthentication)
            #endif
            try Data(value.utf8).write(to: url(key), options: options)
            if Self.cached(key) { cache[key] = value }
            return true
        } catch {
            return false
        }
    }

    public func remove(_ key: String) {
        cache[key] = nil
        try? FileManager.default.removeItem(at: url(key))
    }

    public func keys() -> [String] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: directory.path)) ?? []
        return names.compactMap(Self.key(forFileName:)).sorted()
    }
}

/// Tiene i gettoni di accesso fuori dai file normali (su iOS: nel Portachiavi).
/// - `ult-auth` (la sessione dell'account in uso) va tutta nel deposito protetto;
/// - nei «cassetti» degli altri account (`ult-acct.<id>`) solo il campo `sess` va nel deposito protetto: nel file
///   resta un segnaposto e, leggendo, il testo torna **identico carattere per carattere** (il motore lo verifica).
public final class SplitStore: KeyValueStore {
    private let main: KeyValueStore
    private let secrets: KeyValueStore
    static let marker = "\"__keychain__\""

    public init(main: KeyValueStore, secrets: KeyValueStore) {
        self.main = main; self.secrets = secrets
    }
    static func isSecret(_ key: String) -> Bool { key == "ult-auth" }
    static func isDrawer(_ key: String) -> Bool { key.hasPrefix("ult-acct.") }

    public func value(forKey key: String) -> String? {
        if Self.isSecret(key) { return secrets.value(forKey: key) }
        guard let stored = main.value(forKey: key) else { return nil }
        guard Self.isDrawer(key), let range = JSONScan.topLevelValue(of: "sess", in: stored),
              stored[range] == Self.marker[...] else { return stored }
        // segnaposto senza segreto (Portachiavi svuotato): sessione assente, i dati restano
        return stored.replacingCharacters(in: range, with: secrets.value(forKey: key) ?? "null")
    }

    public func set(_ value: String, forKey key: String) -> Bool {
        if Self.isSecret(key) { return secrets.set(value, forKey: key) }
        guard Self.isDrawer(key), let range = JSONScan.topLevelValue(of: "sess", in: value), value[range].first == "{" else {
            if Self.isDrawer(key) { secrets.remove(key) }
            return main.set(value, forKey: key)
        }
        guard secrets.set(String(value[range]), forKey: key) else { return false }
        return main.set(value.replacingCharacters(in: range, with: Self.marker), forKey: key)
    }

    public func remove(_ key: String) {
        if Self.isSecret(key) || Self.isDrawer(key) { secrets.remove(key) }
        if !Self.isSecret(key) { main.remove(key) }
    }

    public func keys() -> [String] {
        Array(Set(main.keys() + secrets.keys().filter(Self.isSecret))).sorted()
    }
}

/// Trova dove comincia e finisce il valore di un campo al primo livello di un oggetto JSON, senza riscriverlo.
enum JSONScan {
    static func topLevelValue(of name: String, in json: String) -> Range<String.Index>? {
        let s = json.utf8
        var i = s.startIndex
        var depth = 0
        func skipString() -> Bool {                     // `i` sta sulle virgolette di apertura
            s.formIndex(after: &i)
            while i < s.endIndex {
                if s[i] == UInt8(ascii: "\\") { s.formIndex(after: &i); if i == s.endIndex { return false } }
                else if s[i] == UInt8(ascii: "\"") { s.formIndex(after: &i); return true }
                s.formIndex(after: &i)
            }
            return false
        }
        let wanted = Array(("\"" + name + "\"").utf8)
        while i < s.endIndex {
            switch s[i] {
            case UInt8(ascii: "{"), UInt8(ascii: "["): depth += 1; s.formIndex(after: &i)
            case UInt8(ascii: "}"), UInt8(ascii: "]"): depth -= 1; s.formIndex(after: &i)
            case UInt8(ascii: "\""):
                let start = i
                guard skipString() else { return nil }
                if depth == 1, s[start..<i].elementsEqual(wanted), i < s.endIndex, s[i] == UInt8(ascii: ":") {
                    s.formIndex(after: &i)
                    let from = i
                    var inner = 0
                    while i < s.endIndex {
                        let c = s[i]
                        if c == UInt8(ascii: "\"") { guard skipString() else { return nil }; if inner == 0 { break }; continue }
                        if c == UInt8(ascii: "{") || c == UInt8(ascii: "[") { inner += 1 }
                        else if c == UInt8(ascii: "}") || c == UInt8(ascii: "]") { if inner == 0 { break }; inner -= 1; if inner == 0 { s.formIndex(after: &i); break } }
                        else if c == UInt8(ascii: ",") && inner == 0 { break }
                        s.formIndex(after: &i)
                    }
                    return from..<i
                }
            default: s.formIndex(after: &i)
            }
        }
        return nil
    }
}

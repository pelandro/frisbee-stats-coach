import Foundation

/// Le funzioni del motore, con i tipi di Swift. La logica (regole, statistiche, salvataggio, importazione,
/// sincronizzazione) è quella della PWA: qui non si ricalcola nulla.
public final class Engine {
    private let runtime: JSRuntime

    public struct Configuration {
        /// L'identificativo dell'account iCloud: se c'è, i dati si sincronizzano fra i dispositivi (vedi `CloudGateway`).
        public var cloudUser: String?
        /// Un servizio online diverso, solo per le prove.
        public var syncURL: String?
        public var syncKey: String?
        public var reduceMotion = false
        public var version: String?
        public var build: String?
        public init(cloudUser: String? = nil, syncURL: String? = nil, syncKey: String? = nil, reduceMotion: Bool = false, version: String? = nil, build: String? = nil) {
            self.cloudUser = cloudUser; self.syncURL = syncURL; self.syncKey = syncKey; self.reduceMotion = reduceMotion; self.version = version; self.build = build
        }
    }

    public static func bundledScript() throws -> String {
        guard let url = Bundle.module.url(forResource: "engine", withExtension: "js") else { throw EngineError(message: "engine.js non trovato") }
        return try String(contentsOf: url, encoding: .utf8)
    }

    public init(store: KeyValueStore, configuration: Configuration = Configuration(), script: String? = nil) throws {
        runtime = try JSRuntime(script: try script ?? Self.bundledScript(), store: store)
        var args: [String: Any] = ["reduceMotion": configuration.reduceMotion]
        if let user = configuration.cloudUser { args["cloud"] = ["user": user] }
        else if let url = configuration.syncURL, let key = configuration.syncKey { args["sync"] = ["url": url, "key": key] }
        if let v = configuration.version { args["version"] = v }
        if let b = configuration.build { args["build"] = b }
        try command("boot", args)
    }

    private struct Envelope<T: Decodable>: Decodable {
        let ok: Bool
        let result: T?
        let error: String?
    }

    /// Chiama un metodo del motore e ne decodifica il risultato.
    public func query<T: Decodable>(_ method: String, _ args: [String: Any] = [:], as type: T.Type = T.self) throws -> T {
        let envelope = try JSONDecoder().decode(Envelope<T>.self, from: Data(try raw(method, args).utf8))
        guard envelope.ok, let result = envelope.result else { throw EngineError(message: "\(method): \(envelope.error ?? "nessun risultato")") }
        return result
    }

    /// Chiama un metodo che non restituisce nulla di utile.
    public func command(_ method: String, _ args: [String: Any] = [:]) throws {
        struct Outcome: Decodable { let ok: Bool; let error: String? }
        let outcome = try JSONDecoder().decode(Outcome.self, from: Data(try raw(method, args).utf8))
        guard outcome.ok else { throw EngineError(message: "\(method): \(outcome.error ?? "errore")") }
    }

    private func raw(_ method: String, _ args: [String: Any]) throws -> String {
        let data = try JSONSerialization.data(withJSONObject: args)
        return try runtime.call(method, String(decoding: data, as: UTF8.self))
    }

    // MARK: comandi

    /// Un tocco su un'azione della PWA (`data-a` / `data-v`). `human`: l'ha fatto una persona, e subito dopo un cambio di schermata non conta (doppio tocco).
    public func act(_ action: String, _ value: String? = nil, index: Int? = nil, role: String? = nil, x: Double? = nil, y: Double? = nil, human: Bool = false) throws {
        var args: [String: Any] = ["a": action, "human": human]
        if let value { args["v"] = value }
        if let index { args["i"] = index }
        if let role { args["r"] = role }
        if let x, let y { args["x"] = x; args["y"] = y }
        try command("act", args)
    }
    /// «Apri la partita in corso» (`resume`) o «Nuova partita» (`create`) chiesti da fuori: il motore sa da quale schermata si parte.
    public func shortcut(_ what: String) throws { try command("shortcut", ["what": what]) }
    /// Testo scritto in un campo (l'identificativo è quello della PWA).
    public func input(_ id: String, _ value: String, secure: Bool = false) throws { try command("input", ["id": id, "value": value, "type": secure ? "password" : "text"]) }
    /// Campo confermato (come «change» nel browser).
    public func change(_ id: String, _ value: String) throws { try command("change", ["id": id, "value": value]) }
    public func importFiles(_ files: [(name: String, mime: String, data: Data)]) throws {
        try command("importFiles", ["files": files.map { ["name": $0.name, "mime": $0.mime, "b64": $0.data.base64EncodedString()] }])
    }
    public func setPhoto(player: String, jpegDataURL: String) throws { try command("setPhoto", ["player": player, "dataUrl": jpegDataURL]) }
    public func tick() throws { try command("tick") }
    public func setVisible(_ visible: Bool) throws { try command("visibility", ["state": visible ? "visible" : "hidden"]) }
    public func setOnline(_ online: Bool) throws { try command("online", ["value": online]) }
    public func flush() throws { try command("flush") }
    public func shareDone(_ id: Int, completed: Bool) throws { try command("shareDone", ["id": id, "outcome": completed ? "ok" : "cancel"]) }
    public func fetchDone(_ id: Int, status: Int, body: String) throws { try command("fetchDone", ["id": id, "status": status, "body": body]) }
    public func fetchFailed(_ id: Int) throws { try command("fetchFail", ["id": id]) }
    public func locationDone(_ id: Int, latitude: Double?, longitude: Double?) throws {
        var args: [String: Any] = ["id": id]
        if let latitude, let longitude { args["latitude"] = latitude; args["longitude"] = longitude }
        try command("geoDone", args)
    }
    /// Nome del server di sincronizzazione configurato (vuoto se spento).
    public func syncHost() throws -> String { try query("syncHost") }
    public func drain() throws -> DrainResult { try query("drain") }
    /// Ciò che va disegnato adesso.
    public func snapshot() throws -> ViewSnapshot { try query("view") }
    /// Tocca il tasto descritto dalla vista (rispettando il fatto che sia spento).
    public func perform(_ item: ActionItem, human: Bool = false) throws {
        var args: [String: Any] = ["a": item.a, "off": item.isOff, "human": human]
        if let v = item.v { args["v"] = v }
        if let i = item.i { args["i"] = i }
        if let r = item.r { args["r"] = r }
        if let why = item.why { args["why"] = why }
        try command("act", args)
    }
}

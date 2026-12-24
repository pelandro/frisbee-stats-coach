import Foundation

/// Ciò che il motore chiede all'interfaccia o al sistema dopo un comando.
public struct EngineEvent: Decodable, Equatable {
    public struct SharedFile: Decodable, Equatable {
        public let name: String
        public let mime: String
        public let b64: String
        public init(name: String, mime: String, b64: String) { self.name = name; self.mime = mime; self.b64 = b64 }
        public var data: Data { Data(base64Encoded: b64) ?? Data() }
    }
    public enum Kind: String, Decodable {
        case changed, toast, toastHide, haptic, share, download, clipboard, fetch, geolocate, pickFile, pickPhoto, reload, error
    }
    public let type: Kind
    public let id: Int?
    public let message: String?
    public let undo: Bool?
    public let label: String?          // il nome del tasto dell'avviso: «Annulla», «Ripristina», «Correggi»
    public let error: Bool?
    public let why: Bool?
    public let kind: String?
    public let files: [SharedFile]?
    public let name: String?
    public let mime: String?
    public let b64: String?
    public let text: String?
    public let url: String?
    public let method: String?
    public let headers: [String: String]?
    public let body: String?
    public let player: String?
}

public struct DrainResult: Decodable {
    public let events: [EngineEvent]
    /// Millisecondi al prossimo timer del motore (nil = nessuno): l'app programma un `tick`.
    public let nextTimer: Double?
}

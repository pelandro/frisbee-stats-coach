import Foundation

/// L'immagine per la chat: i dati li prepara il motore (`cardData` in app/js/20a-immagine.js), la disegna l'app.
public struct StaffCard: Decodable, Equatable {
    public struct Tile: Decodable, Equatable {
        public let label: String
        public let value: String
        public let note: String
    }
    public struct Best: Decodable, Equatable {
        public let name: String
        public let note: String
        public let value: String
    }
    /// Il tipo con cui il motore consegna questi dati al posto di un file vero.
    public static let mime = "application/x-ultimate-card"

    public let name: String
    public let info: String
    public let result: String
    public let kind: String            // w | l | d | live
    public let us: Int
    public let them: Int
    public let tiles: [Tile]
    public let top: [Best]
}

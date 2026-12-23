import Foundation

/// Un disegno (grafico o campo) prodotto dal motore: forme in coordinate proprie, da scalare allo schermo.
public struct Drawing: Decodable, Equatable {
    public struct Op: Decodable, Equatable {
        public let k: String               // "shape" | "text"
        // forma
        public let d: String?
        public let fill: String?           // "#rrggbb", "#rrggbbaa" o il nome di un colore del tema
        public let stroke: String?
        public let width: Double?
        public let opacity: Double?
        public let fillOpacity: Double?
        public let dash: [Double]?
        public let round: Bool?
        // testo
        public let x: Double?
        public let y: Double?
        public let s: String?
        public let size: Double?
        public let bold: Bool?
        public let anchor: String?         // start | middle | end
        public let middle: Bool?
        public let angle: Double?
    }
    public let minX: Double?
    public let minY: Double?
    public let width: Double
    public let height: Double
    public let label: String
    /// Azione da eseguire con le coordinate del tocco (il campo dal vivo).
    public let tap: String?
    public let ops: [Op]
}

public enum PathCommand: Equatable {
    case move(Double, Double)
    case line(Double, Double)
    case curve(Double, Double, Double, Double, Double, Double)
    case quad(Double, Double, Double, Double)
    case close

    /// Legge i tracciati del motore: solo comandi assoluti M L C Q Z separati da spazi.
    public static func parse(_ d: String) -> [PathCommand] {
        var out: [PathCommand] = []
        var tokens = d.split(separator: " ")[...]
        var command: Substring = ""
        func numbers(_ n: Int) -> [Double]? {
            guard tokens.count >= n else { return nil }
            let values = tokens.prefix(n).compactMap { Double($0) }
            guard values.count == n else { return nil }
            tokens = tokens.dropFirst(n)
            return values
        }
        while let token = tokens.first {
            if token.count == 1, "MLCQZ".contains(token) { command = token; tokens = tokens.dropFirst() }
            switch command {
            case "M": guard let v = numbers(2) else { return out }; out.append(.move(v[0], v[1]))
            case "L": guard let v = numbers(2) else { return out }; out.append(.line(v[0], v[1]))
            case "C": guard let v = numbers(6) else { return out }; out.append(.curve(v[0], v[1], v[2], v[3], v[4], v[5]))
            case "Q": guard let v = numbers(4) else { return out }; out.append(.quad(v[0], v[1], v[2], v[3]))
            case "Z": out.append(.close); command = ""
            default: return out
            }
        }
        return out
    }
}

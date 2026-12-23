import ActivityKit
import Foundation

/// Ciò che il punteggio sul blocco schermo mostra. Lo usano l'app (che lo scrive) e il widget (che lo disegna).
@available(iOS 16.1, *)
struct GameActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var us: Int
        var them: Int
        var status: String          // «Meta 7 · Attacco»
        var possession: String      // «Disco nostro»
        var startedAt: Date?
    }

    var gameID: String
    var gameName: String
}

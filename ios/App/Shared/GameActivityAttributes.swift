import ActivityKit
import Foundation

/// Ciò che il punteggio sul blocco schermo mostra. Lo usano l'app (che lo scrive) e il widget (che lo disegna).
/// I campi dopo `startedAt` sono facoltativi: un'attività avviata da una versione precedente dell'app resta leggibile.
@available(iOS 16.1, *)
struct GameActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var us: Int
        var them: Int
        var status: String          // «Meta 7 · Attacco»
        var possession: String      // «Disco nostro»
        var startedAt: Date?
        var side: String?           // us · them · pull · line
        var attack: Bool?
        var cap: Int?
        var timeoutEnd: Date?
        var last: String?           // «Goal #5, assist #6»
    }

    var gameID: String
    var gameName: String
}

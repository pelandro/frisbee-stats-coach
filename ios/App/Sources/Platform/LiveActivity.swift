import ActivityKit
import Foundation
import UltimateCore

/// Il punteggio sul blocco schermo (e nella Dynamic Island) mentre una partita è in corso.
/// Si aggiorna quando nell'app cambia qualcosa; non usa notifiche da server.
@MainActor
final class LiveActivityController {
    private var last: GameActivity?
    /// La partita per cui l'attività è già stata avviata: se l'utente la toglie dal blocco schermo non ricompare.
    private var startedFor: String?
    private var work: Task<Void, Never>?

    func update(_ game: GameActivity?, force: Bool = false) {
        guard force || game != last else { return }
        last = game
        guard #available(iOS 16.2, *) else { return }
        // una richiesta alla volta, nell'ordine in cui arrivano
        work = Task { [previous = work] in
            await previous?.value
            await self.apply(game)
        }
    }

    @available(iOS 16.2, *)
    private func apply(_ game: GameActivity?) async {
        let running = Activity<GameActivityAttributes>.activities
        for activity in running where activity.attributes.gameID != game?.id {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        guard let game else { startedFor = nil; return }
        let state = GameActivityAttributes.ContentState(
            us: game.us, them: game.them, status: game.status, possession: game.possession,
            startedAt: game.startedAt.map { Date(timeIntervalSince1970: $0 / 1000) })
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(4 * 3600))
        if let activity = running.first(where: { $0.attributes.gameID == game.id }) {
            startedFor = game.id
            await activity.update(content)
        } else if startedFor != game.id, ActivityAuthorizationInfo().areActivitiesEnabled {
            let attributes = GameActivityAttributes(gameID: game.id, gameName: game.name)
            if (try? Activity.request(attributes: attributes, content: content, pushType: nil)) != nil { startedFor = game.id }
        }
    }
}

import ActivityKit
import Foundation
import os
import UltimateCore

/// Il punteggio sul blocco schermo (e nella Dynamic Island) mentre una partita è in corso.
/// Si aggiorna quando nell'app cambia qualcosa; non usa notifiche da server.
@MainActor
final class LiveActivityController {
    private var last: GameActivity?
    /// La partita per cui l'attività è già stata avviata: se l'utente la toglie dal blocco schermo non ricompare.
    private var startedFor: String?
    private var work: Task<Void, Never>?
    /// Nel registro di sistema: solo l'esito, mai nomi o punteggi.
    private static let log = Logger(subsystem: "it.ultimatestats", category: "liveactivity")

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
        // il nome fa parte dei dati fissi dell'attività: se la partita cambia nome se ne apre una nuova
        for activity in running where activity.attributes.gameID != game?.id || activity.attributes.gameName != game?.name {
            if activity.attributes.gameID == game?.id, activity.activityState == .active { startedFor = nil }
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        guard let game else { startedFor = nil; return }
        let state = GameActivityAttributes.ContentState(
            us: game.us, them: game.them, status: game.status, possession: game.possession,
            startedAt: game.startedAt.map { Date(timeIntervalSince1970: $0 / 1000) },
            side: game.side, attack: game.attack, cap: game.cap, timeoutEnd: game.timeoutEnd.map { Date(timeIntervalSince1970: $0 / 1000) }, last: game.last)
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(4 * 3600))
        if let activity = running.first(where: { $0.attributes.gameID == game.id && $0.attributes.gameName == game.name }) {
            startedFor = game.id
            await activity.update(content)
        } else if startedFor != game.id {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                Self.log.notice("attività in tempo reale disattivate")
                return
            }
            let attributes = GameActivityAttributes(gameID: game.id, gameName: game.name)
            do {
                _ = try Activity.request(attributes: attributes, content: content, pushType: nil)
                startedFor = game.id
                Self.log.notice("attività avviata")
            } catch {
                Self.log.error("attività non avviata: \(String(describing: error), privacy: .public)")
            }
        }
    }
}

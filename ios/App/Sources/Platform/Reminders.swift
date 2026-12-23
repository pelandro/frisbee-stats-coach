import Foundation
import UserNotifications
import UltimateCore

/// Un promemoria **sul dispositivo** se si lascia una partita in corso: nessun server, spento finché non lo si attiva.
@MainActor
final class Reminders: ObservableObject {
    private static let key = "gameReminder"
    private static let id = "game-open"
    /// Le chiamate al servizio notifiche di iOS possono restare in attesa: mai sul filo principale.
    /// Una coda in serie, così «togli» e «programma» restano nell'ordine.
    private static let queue = DispatchQueue(label: "reminders", qos: .utility)
    static let hours = 3.0
    @Published private(set) var enabled = UserDefaults.standard.bool(forKey: Reminders.key)

    /// `false` se iOS non permette le notifiche di questa app.
    func setEnabled(_ on: Bool) async -> Bool {
        if on {
            let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
            guard granted else { return false }
        }
        enabled = on
        UserDefaults.standard.set(on, forKey: Self.key)
        if !on { remove() }
        return true
    }

    func appBackgrounded(game: GameActivity?) {
        cancel()
        guard enabled, let game else { return }
        let content = UNMutableNotificationContent()
        content.title = "Partita ancora aperta"
        content.body = "\(game.name): \(game.us)–\(game.them). Se è finita, chiudila: entra nelle statistiche."
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: Self.hours * 3600, repeats: false)
        let request = UNNotificationRequest(identifier: Self.id, content: content, trigger: trigger)
        Self.queue.async { UNUserNotificationCenter.current().add(request) }
    }

    /// Toglie il promemoria. A funzione spenta non si tocca il servizio notifiche.
    func cancel() {
        if enabled { remove() }
    }

    private func remove() {
        let id = Self.id
        Self.queue.async {
            let center = UNUserNotificationCenter.current()
            center.removePendingNotificationRequests(withIdentifiers: [id])
            center.removeDeliveredNotifications(withIdentifiers: [id])
        }
    }
}

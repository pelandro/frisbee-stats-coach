import AppIntents
import Foundation

/// Ciò che Siri, Spotlight, l'app Comandi e il tasto Azione possono chiedere: solo aprire l'app nel punto giusto.
/// Nessuna azione di gioco si registra da fuori: un tocco sbagliato in tasca non deve cambiare una partita.
enum ShortcutRequest: String {
    case resume, create

    static let posted = Notification.Name("ShortcutRequest")
    /// Resta qui finché l'app non è pronta a esaudirla (può essere appena partita).
    @MainActor static var pending: ShortcutRequest?

    @MainActor static func ask(_ request: ShortcutRequest) {
        pending = request
        NotificationCenter.default.post(name: posted, object: nil)
    }
}

struct ResumeGameIntent: AppIntent {
    static var title: LocalizedStringResource = "Apri la partita in corso"
    static var description = IntentDescription("Apre Ultimate Stats sulla partita che stai registrando.")
    static var openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        ShortcutRequest.ask(.resume)
        return .result()
    }
}

struct NewGameIntent: AppIntent {
    static var title: LocalizedStringResource = "Nuova partita"
    static var description = IntentDescription("Apre Ultimate Stats sulla schermata per creare una partita.")
    static var openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        ShortcutRequest.ask(.create)
        return .result()
    }
}

struct UltimateShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: ResumeGameIntent(),
                    phrases: ["Apri la partita in corso in \(.applicationName)", "Riprendi la partita in \(.applicationName)"],
                    shortTitle: "Partita in corso", systemImageName: "sportscourt")
        AppShortcut(intent: NewGameIntent(),
                    phrases: ["Nuova partita in \(.applicationName)", "Crea una partita in \(.applicationName)"],
                    shortTitle: "Nuova partita", systemImageName: "plus.circle")
    }
}

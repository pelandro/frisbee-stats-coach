import LocalAuthentication
import SwiftUI
import UIKit

/// Blocco facoltativo dell'app con Face ID / Touch ID (o il codice del dispositivo, se il volto non va).
/// Protegge dagli sguardi chi ha il telefono in mano sbloccato; spento finché non lo si attiva.
@MainActor
final class AppLock: ObservableObject {
    private static let key = "appLock"
    @Published private(set) var enabled: Bool
    private var locked: Bool
    /// La richiesta automatica parte una volta a ogni rientro: se si annulla resta il tasto «Sblocca».
    private var asked = false
    private var window: UIWindow?

    init() {
        let on = UserDefaults.standard.bool(forKey: Self.key)
        enabled = on
        locked = on
    }

    /// Si chiede a iOS una volta sola: la domanda passa da un servizio di sistema e la vista la rilegge spesso.
    static let biometryName: String = {
        let context = LAContext()
        _ = context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        switch context.biometryType {
        case .faceID: return "Face ID"
        case .touchID: return "Touch ID"
        default: return "codice del dispositivo"
        }
    }()

    /// Attiva o disattiva, solo dopo essersi fatti riconoscere. `false` se non è stato possibile.
    func setEnabled(_ on: Bool) async -> Bool {
        guard await authenticate(on ? "Attiva il blocco dell’app" : "Disattiva il blocco dell’app") else { return false }
        enabled = on
        UserDefaults.standard.set(on, forKey: Self.key)
        return true
    }

    private func authenticate(_ reason: String) async -> Bool {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else { return false }
        return (try? await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)) ?? false
    }

    func scenePhaseChanged(_ phase: ScenePhase) {
        guard enabled else { hide(); return }
        switch phase {
        case .background:
            locked = true
            asked = false
            show()
        case .inactive:
            show()      // nell'elenco delle app aperte non si vedono i dati
        case .active:
            guard locked else { hide(); return }
            show()
            if !asked { asked = true; unlock() }
        @unknown default:
            break
        }
    }

    func unlock() {
        Task {
            var error: NSError?
            // senza più un codice sul dispositivo non c'è con che cosa sbloccare: non si chiude fuori nessuno
            let noPasscode = !LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: &error)
                && error?.code == LAError.passcodeNotSet.rawValue
            if noPasscode { locked = false; hide(); return }
            if await authenticate("Sblocca Ultimate Stats") { locked = false; hide() }
        }
    }

    /// Una finestra sopra a tutto, anche ai pannelli e alla condivisione.
    private func show() {
        if window == nil {
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else { return }
            scene.windows.forEach { $0.endEditing(true) }
            let cover = UIWindow(windowScene: scene)
            cover.windowLevel = .alert + 1
            cover.rootViewController = UIHostingController(rootView: LockView(lock: self))
            // VoiceOver non deve raggiungere ciò che sta sotto
            cover.rootViewController?.view.accessibilityViewIsModal = true
            window = cover
        }
        window?.isHidden = false
    }

    private func hide() {
        window?.isHidden = true
        window = nil
    }
}

private struct LockView: View {
    let lock: AppLock

    var body: some View {
        VStack(spacing: 18) {
            Image(systemName: "lock.fill").font(.system(size: 44)).accessibilityHidden(true)
            Text("Ultimate Stats è bloccata").font(.headline)
            Button("Sblocca") { lock.unlock() }.buttonStyle(.borderedProminent).controlSize(.large)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(uiColor: .systemBackground).ignoresSafeArea())
    }
}

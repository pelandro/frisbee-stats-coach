import SwiftUI
import UIKit
import UltimateCore

/// Le impostazioni che esistono solo nell'app, in fondo alla scheda «Impostazioni».
struct DeviceSettingsView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        DeviceSettingsCard(lock: model.lock, reminders: model.reminders, cloud: model.cloudState)
        Text(Self.version).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu)
            .frame(maxWidth: .infinity).padding(.top, 2)
    }
}

extension DeviceSettingsView {
    /// «Versione 1.0.0 (8.1)», come la scrive TestFlight.
    static var version: String {
        let info = Bundle.main.infoDictionary, number = info?["CFBundleShortVersionString"] as? String ?? "", build = info?["CFBundleVersion"] as? String ?? ""
        return "Versione \(number)" + (build.isEmpty ? "" : " (\(build))")
    }
}

private struct DeviceSettingsCard: View {
    @ObservedObject var lock: AppLock
    @ObservedObject var reminders: Reminders
    let cloud: CloudAccount.State
    @State private var problem: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionTitle(text: "Su questo dispositivo")
            Card(spacing: 0) {
                // quando iCloud funziona lo dice già «Salvataggio»: qui compare solo se c'è qualcosa da sapere o da fare
                if let (title, text) = cloudNote {
                    row(title, text, symbol: "icloud.slash.fill").padding(.vertical, 11)
                    Separator(inset: 50)
                }
                Toggle(isOn: Binding(get: { lock.enabled }, set: { on in
                    Task { problem = await lock.setEnabled(on) ? nil : "Non riesco a usare \(AppLock.biometryName): controlla che il dispositivo abbia un codice di blocco." }
                })) {
                    row("Blocca l’app con \(AppLock.biometryName)", "Lo chiede ogni volta che torni nell’app.", symbol: "faceid")
                }
                .padding(.vertical, 11)
                Separator(inset: 50)
                Toggle(isOn: Binding(get: { reminders.enabled }, set: { on in
                    Task { problem = await reminders.setEnabled(on) ? nil : "Le notifiche di Ultimate Stats sono disattivate nelle Impostazioni di iOS." }
                })) {
                    row("Promemoria partita aperta", "Una notifica se lasci una partita in corso per \(Int(Reminders.hours)) ore.", symbol: "bell.fill")
                }
                .padding(.vertical, 11)
                Separator(inset: 50)
                row("Punteggio sul blocco schermo", "Compare da solo quando una partita è in corso. Si disattiva nelle Impostazioni di iOS → Ultimate Stats → Attività in tempo reale.",
                    symbol: "lock.iphone").padding(.vertical, 11)
                if let problem {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(problem).font(.jakarta(14, .semibold)).foregroundColor(Palette.loss)
                        Button("Apri le Impostazioni di iOS") {
                            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
                        }
                        .font(.jakarta(14, .bold)).foregroundColor(Palette.ac).buttonStyle(PressStyle())
                    }
                    .padding(.vertical, 8)
                }
            }
            .tint(Palette.acFill)
        }
    }

    private var cloudNote: (title: String, text: String)? {
        switch cloud {
        case .ready: return nil
        case .signedOut: return ("Sincronizzazione iCloud spenta", "Per ritrovare le partite anche sugli altri tuoi dispositivi accedi a iCloud nelle Impostazioni di iOS.")
        case .notIncluded: return ("Sincronizzazione iCloud non disponibile", "Questa versione dell’app non la comprende: i dati restano su questo dispositivo.")
        case .unknown: return ("iCloud non risponde", "Riprovo da solo. Intanto i dati sono al sicuro su questo dispositivo.")
        }
    }

    private func row(_ title: String, _ detail: String, symbol: String) -> some View {
        HStack(spacing: 14) {
            IconBadge(symbol: symbol)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx)
                Text(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

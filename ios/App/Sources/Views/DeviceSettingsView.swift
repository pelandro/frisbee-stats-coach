import SwiftUI
import UIKit
import UltimateCore

/// Le impostazioni che esistono solo nell'app, in fondo alla scheda «Impostazioni».
struct DeviceSettingsView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        DeviceSettingsCard(lock: model.lock, reminders: model.reminders, cloud: model.cloudState)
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
                row("Sincronizzazione iCloud", cloudText, symbol: "icloud.fill", color: "#0a84ff").padding(.vertical, 11)
                Separator(inset: 50)
                Toggle(isOn: Binding(get: { lock.enabled }, set: { on in
                    Task { problem = await lock.setEnabled(on) ? nil : "Non riesco a usare \(AppLock.biometryName): controlla che il dispositivo abbia un codice di blocco." }
                })) {
                    row("Blocca l’app con \(AppLock.biometryName)", "Lo chiede ogni volta che torni nell’app.", symbol: "faceid", color: "#30b46c")
                }
                .padding(.vertical, 11)
                Separator(inset: 50)
                Toggle(isOn: Binding(get: { reminders.enabled }, set: { on in
                    Task { problem = await reminders.setEnabled(on) ? nil : "Le notifiche di Ultimate Stats sono disattivate nelle Impostazioni di iOS." }
                })) {
                    row("Promemoria partita aperta", "Una notifica se lasci una partita in corso per \(Int(Reminders.hours)) ore.", symbol: "bell.fill", color: "#ff375f")
                }
                .padding(.vertical, 11)
                Separator(inset: 50)
                row("Punteggio sul blocco schermo", "Compare da solo quando una partita è in corso. Si disattiva nelle Impostazioni di iOS → Ultimate Stats → Attività in tempo reale.",
                    symbol: "lock.iphone", color: "#5e5ce6").padding(.vertical, 11)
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

    private var cloudText: String {
        switch cloud {
        case .ready: return "Attiva: le partite passano da sole fra i tuoi dispositivi con lo stesso account Apple."
        case .signedOut: return "Spenta: accedi a iCloud nelle Impostazioni di iOS. I dati restano su questo dispositivo."
        case .notIncluded: return "Non inclusa in questa versione dell’app: i dati restano su questo dispositivo."
        case .unknown: return "Non riesco a controllare iCloud adesso. I dati restano su questo dispositivo."
        }
    }

    private func row(_ title: String, _ detail: String, symbol: String, color: String) -> some View {
        HStack(spacing: 14) {
            Image(systemName: symbol).font(.system(size: 16, weight: .semibold)).foregroundColor(.white)
                .frame(width: 36, height: 36)
                .background((Palette.hex(color) ?? Palette.acFill).gradient, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx)
                Text(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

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
        VStack(alignment: .leading, spacing: 8) {
            Text("Su questo dispositivo").font(.title3.weight(.bold)).accessibilityAddTraits(.isHeader)
            Card {
                VStack(alignment: .leading, spacing: 14) {
                    row("Sincronizzazione iCloud", cloudText, systemImage: "icloud")
                    Divider()
                    Toggle(isOn: Binding(get: { lock.enabled }, set: { on in
                        Task { problem = await lock.setEnabled(on) ? nil : "Non riesco a usare \(AppLock.biometryName): controlla che il dispositivo abbia un codice di blocco." }
                    })) {
                        row("Blocca l’app con \(AppLock.biometryName)", "Lo chiede ogni volta che torni nell’app.", systemImage: "faceid")
                    }
                    Divider()
                    Toggle(isOn: Binding(get: { reminders.enabled }, set: { on in
                        Task { problem = await reminders.setEnabled(on) ? nil : "Le notifiche di Ultimate Stats sono disattivate nelle Impostazioni di iOS." }
                    })) {
                        row("Promemoria partita aperta", "Una notifica se lasci una partita in corso per \(Int(Reminders.hours)) ore.", systemImage: "bell")
                    }
                    Divider()
                    row("Punteggio sul blocco schermo", "Compare da solo quando una partita è in corso. Si disattiva nelle Impostazioni di iOS → Ultimate Stats → Attività in tempo reale.", systemImage: "lock.iphone")
                    if let problem {
                        Text(problem).font(.footnote).foregroundStyle(.red)
                        Button("Apri le Impostazioni di iOS") {
                            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
                        }
                        .font(.footnote)
                    }
                }
            }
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

    private func row(_ title: String, _ detail: String, systemImage: String) -> some View {
        Label {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                Text(detail).font(.footnote).foregroundStyle(.secondary)
            }
        } icon: {
            Image(systemName: systemImage)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

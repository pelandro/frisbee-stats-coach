import SwiftUI
import UltimateCore

/// Schermata «Partite».
struct HomeView: View {
    @EnvironmentObject private var model: AppModel
    let home: HomeModel
    let notices: [Block]

    var body: some View {
        List {
            Section {
                Text(home.status).font(.footnote).foregroundStyle(home.statusBad ? Color.red : Color.secondary)
                if let account = home.account {
                    Label("Account in uso: \(account)", systemImage: "person.crop.circle").font(.footnote)
                }
                BlocksView(blocks: notices)
            }
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)

            if let live = home.live, let open = live.open {
                Section("Partita in corso") {
                    Button { model.tap(open) } label: { GameRow(game: live) }
                }
            }
            if let welcome = home.welcome {
                Section {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(welcome.title).font(.title2.weight(.bold))
                        Text("Registra le partite meta per meta e ottieni statistiche per giocatore, squadra, evento e avversario.")
                            .foregroundStyle(.secondary)
                        Text("1. Aggiungi i giocatori · 2. Crea la partita · 3. Registra le mete").font(.footnote).foregroundStyle(.secondary)
                        ActionButton(item: welcome.action, look: .big)
                    }
                    .padding(.vertical, 6)
                }
            }
            if let create = home.create {
                Section { ActionButton(item: create, look: .big) }
                    .listRowBackground(Color.clear)
            }
            if !home.events.isEmpty {
                Section("Eventi") {
                    ForEach(home.events) { event in
                        Button {
                            if let open = event.open { model.tap(open) }
                        } label: {
                            HStack {
                                VStack(alignment: .leading) {
                                    Text(event.name).foregroundStyle(.primary)
                                    Text(event.record).font(.footnote).foregroundStyle(.secondary)
                                }
                                Spacer()
                                Text("\(event.games ?? 0)").foregroundStyle(.secondary)
                                Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.tertiary).accessibilityHidden(true)
                            }
                        }
                    }
                }
            }
            if !home.games.isEmpty {
                Section(home.events.isEmpty ? "Partite" : "Senza evento") {
                    ForEach(home.games) { game in
                        Button {
                            if let open = game.open { model.tap(open) }
                        } label: { GameRow(game: game) }
                            .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                                if let remove = game.remove {
                                    Button(role: .destructive) { model.tap(remove) } label: { Label("Elimina", systemImage: "trash") }
                                }
                            }
                            .contextMenu {
                                if let open = game.open { Button("Apri") { model.tap(open) } }
                                if let remove = game.remove { Button("Elimina partita", role: .destructive) { model.tap(remove) } }
                            }
                    }
                }
            }
            Section {
                ActionButton(item: home.newEvent).listRowSeparator(.hidden)
                ActionButton(item: home.importPDF).listRowSeparator(.hidden)
            }
        }
        .listStyle(.insetGrouped)
    }
}

private struct GameRow: View {
    let game: GameSummary

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(game.name).font(.headline).foregroundStyle(.primary)
                Spacer()
                Text(game.statusLabel)
                    .font(.caption.weight(.bold))
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(color.opacity(0.18), in: Capsule())
                    .foregroundStyle(color)
            }
            HStack(alignment: .firstTextBaseline) {
                Text("\(game.us) – \(game.them)").font(.title2.weight(.heavy).monospacedDigit()).foregroundStyle(.primary)
                if let point = game.point { Text(game.running == true ? "Meta \(point) in corso" : "Meta \(point)").font(.footnote).foregroundStyle(.secondary) }
            }
            Text(game.meta.joined(separator: " · ")).font(.footnote).foregroundStyle(.secondary)
        }
        .accessibilityElement(children: .combine)
    }

    private var color: Color {
        switch game.status {
        case "won", "ready": return Color(light: "#15805a", dark: "#4cd295")
        case "lost": return Color(light: "#c62a1f", dark: "#ff7a6e")
        case "live": return Color(light: "#2563a8", dark: "#7db4ff")
        default: return .secondary
        }
    }
}

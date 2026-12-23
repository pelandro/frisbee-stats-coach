import SwiftUI
import UltimateCore

/// La partita dal vivo. Ogni tasto, il suo stato (acceso/spento) e il motivo arrivano dal motore.
struct LiveView: View {
    @EnvironmentObject private var model: AppModel
    let live: LiveModel
    let notices: [Block]

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                header
                BlocksView(blocks: notices)
                if let setup = live.setup { SetupView(setup: setup) }
                if let point = live.point { PointView(point: point) }
                controls
                BlocksView(blocks: live.recap ?? [])
            }
            .padding(16)
            .frame(maxWidth: 720)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private var header: some View {
        VStack(spacing: 4) {
            ScoreHeader(header: GameHeader(name: live.name ?? "", us: live.us ?? 0, them: live.them ?? 0,
                                           info: live.info ?? [], status: live.status ?? ""))
            if let start = live.startedAt, live.finished != true {
                HStack(spacing: 14) {
                    Label { Text(Date(timeIntervalSince1970: start / 1000), style: .timer) } icon: { Image(systemName: "stopwatch") }
                    if let pointStart = live.point?.startedAt {
                        Label { Text(Date(timeIntervalSince1970: pointStart / 1000), style: .timer) } icon: { Image(systemName: "flag") }
                            .accessibilityLabel("Durata della meta in corso")
                    }
                    Text("a \(live.cap ?? 15)")
                }
                .font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
            }
        }
    }

    @ViewBuilder private var controls: some View {
        if let timeouts = live.timeouts {
            HStack(spacing: 8) {
                ForEach(Array(timeouts.buttons.enumerated()), id: \.offset) { ActionButton(item: $0.element) }
            }
            if !timeouts.taken.isEmpty {
                Text("⏸ " + timeouts.taken.joined(separator: ", ")).font(.footnote).foregroundStyle(.secondary)
            }
            if let undo = timeouts.undo { ActionButton(item: undo) }
        }
        if let undo = live.undo { ActionButton(item: undo) }
        if let edit = live.editLast { ActionButton(item: edit) }
        if let end = live.end { ActionButton(item: end) }
    }
}

private struct SetupView: View {
    @EnvironmentObject private var model: AppModel
    let setup: LiveModel.Setup

    var body: some View {
        Card {
            Text("Meta \(setup.number)").font(.title2.weight(.bold)).accessibilityAddTraits(.isHeader)
            if setup.capReached { Text("Punteggio massimo \(setup.cap) raggiunto").foregroundStyle(.red) }
            if let note = setup.note { Text(note).font(.subheadline).foregroundStyle(.secondary) }
            if let ready = setup.ready {
                Label(ready.title, systemImage: ready.ok ? "checkmark.circle.fill" : "circle.dashed").font(.headline)
                Text(ready.detail).font(.subheadline).foregroundStyle(.secondary)
            }
            HStack(spacing: 8) { ForEach(Array(setup.types.enumerated()), id: \.offset) { ActionButton(item: $0.element) } }
            if let half = setup.half { ActionButton(item: half) }
            Text("Linea: \(setup.selected)/\(setup.need)").font(.headline.monospacedDigit())
            if let message = setup.message { Text(message).font(.footnote).foregroundStyle(.red) }
            ForEach(Array(setup.quick.enumerated()), id: \.offset) { ActionButton(item: $0.element) }
        }
        BlocksView(blocks: setup.mixed)
        ForEach(Array(setup.sections.enumerated()), id: \.offset) { _, section in
            VStack(alignment: .leading, spacing: 8) {
                if !section.title.isEmpty { Text(section.title).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary) }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), spacing: 8)], spacing: 8) {
                    ForEach(section.players) { player in PlayerTile(player: player) }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        ActionButton(item: setup.start, look: .big)
    }
}

private struct PlayerTile: View {
    @EnvironmentObject private var model: AppModel
    let player: LiveModel.Player

    private var detail: String {
        if player.role == "H" { return "Handler · \(player.played)" }
        if player.role == "C" { return "Cutter · \(player.played)" }
        return "\(player.played)"
    }
    private var spoken: String {
        var text = player.name
        if let number = player.num { text += ", numero \(number)" }
        return text + ", mete giocate \(player.played)"
    }

    var body: some View {
        Button {
            model.act("tog", player.id)
        } label: {
            VStack(spacing: 2) {
                Text(player.num.map { "\($0)" } ?? "–").font(.title3.weight(.heavy).monospacedDigit())
                Text(player.name).font(.footnote.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.7)
                Text(detail)
                    .font(.caption2).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, minHeight: 68)
            .background(player.selected ? Color.accentColor.opacity(0.25) : Color(uiColor: .secondarySystemGroupedBackground),
                        in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(player.selected ? Color.accentColor : .clear, lineWidth: 2))
            .opacity(player.dimmed ? 0.4 : 1)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
        .accessibilityAddTraits(player.selected ? [.isButton, .isSelected] : .isButton)
    }
}

private struct PointView: View {
    @EnvironmentObject private var model: AppModel
    let point: LiveModel.Point

    var body: some View {
        Card {
            HStack {
                Text("Meta \(point.number) · \(point.type)").font(.title3.weight(.bold))
                Spacer()
                Text(point.possession == "pull" ? "Pull" : point.possession == "us" ? "Disco nostro" : "Disco avversario")
                    .font(.caption.weight(.bold)).padding(.horizontal, 8).padding(.vertical, 3)
                    .background((point.possession == "them" ? Color.orange : Color.accentColor).opacity(0.2), in: Capsule())
            }
            if let pull = point.pull { ActionButton(item: pull, look: .big) }
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible(), spacing: 8)], spacing: 8) {
                ForEach(Array(point.main.enumerated()), id: \.offset) { ActionButton(item: $0.element, look: .big) }
            }
        }
        // registrazione avanzata: campo toccabile, passaggi e comandi, gli stessi della PWA
        BlocksView(blocks: point.panel)
        if !point.events.isEmpty {
            Card {
                ForEach(Array(point.events.enumerated()), id: \.offset) { _, event in
                    HStack {
                        Text(event.text).font(.subheadline)
                        Spacer()
                        if let edit = event.edit { Button(edit.label) { model.tap(edit) }.font(.subheadline) }
                    }
                }
            }
        }
        Card {
            Text("In campo").font(.headline)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), spacing: 8)], spacing: 8) {
                ForEach(point.players) { player in
                    Button { model.tap(player.action) } label: {
                        VStack(spacing: 2) {
                            Text(player.name).font(.footnote.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.7)
                            Text(marks(player)).font(.caption2)
                        }
                        .frame(maxWidth: .infinity, minHeight: 34)
                    }
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.roundedRectangle(radius: ActionButton.corner))
                    .tint(.gray)
                }
            }
            Text(point.zone).font(.footnote).foregroundStyle(.secondary)
            HStack(spacing: 8) { ForEach(Array(point.zoneButtons.enumerated()), id: \.offset) { ActionButton(item: $0.element) } }
        }
        HStack(spacing: 8) {
            ForEach(Array(point.extra.enumerated()), id: \.offset) { ActionButton(item: $0.element) }
        }
    }

    private func marks(_ player: LiveModel.OnField) -> String {
        var parts: [String] = []
        if player.injured { parts.append("🚑") }
        if player.stars > 0 { parts.append("⭐️\(player.stars)") }
        if player.skulls > 0 { parts.append("💀\(player.skulls)") }
        if player.turnovers > 0 { parts.append("TO \(player.turnovers)") }
        return parts.isEmpty ? " " : parts.joined(separator: " ")
    }
}

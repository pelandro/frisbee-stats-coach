import SwiftUI
import UltimateCore

/// La partita dal vivo. Ogni tasto, il suo stato (acceso/spento) e il motivo arrivano dal motore.
/// Le azioni che contano (inizia la meta, goal, turnover…) restano in basso, sotto il pollice.
struct LiveView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var verticalSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let live: LiveModel
    let notices: [Block]

    /// Che cosa si sta facendo: scegliere la linea di una meta o giocarla. Quando cambia si riparte dalla cima della pagina.
    private var phase: String { live.point.map { "meta \($0.number)" } ?? "linea \(live.setup?.number ?? 0)" }

    /// iPhone in orizzontale: lo schermo è basso, i tasti vanno di lato.
    private var short: Bool { verticalSize == .compact }

    var body: some View {
        ScrollViewReader { proxy in
            Group {
                if short {
                    HStack(spacing: 0) {
                        page
                        ViewThatFits(in: .vertical) { dock(.short, proxy); ScrollView(showsIndicators: false) { dock(.short, proxy) } }.frame(width: 310)
                    }
                } else if sizeClass == .regular {
                    GeometryReader { space in
                        // iPad in orizzontale: i tasti stanno di lato, sotto il pollice destro, e la pagina resta tutta visibile
                        if space.size.width > space.size.height && space.size.width >= 1000 {
                            HStack(spacing: 0) {
                                page
                                VStack(spacing: 0) { Spacer(minLength: 0); dock(.side, proxy); Spacer(minLength: 0).frame(maxHeight: 60) }.frame(width: 300)
                            }
                        } else {
                            page.pinned(.bottom) { dock(.bottom, proxy) }
                        }
                    }
                } else {
                    page.pinned(.bottom) { dock(.bottom, proxy) }
                }
            }
            .onChange(of: phase) { _ in proxy.scrollTo("cima", anchor: .top) }
        }
    }

    private var page: some View {
        ScrollView {
            Group {
                if sizeClass == .regular, !short, let recap = live.recap, !recap.isEmpty {
                    HStack(alignment: .top, spacing: 20) {
                        VStack(spacing: 14) { main }.frame(maxWidth: .infinity)
                        VStack(spacing: 14) { BlocksView(blocks: recap) }.frame(maxWidth: 400)
                    }
                    .frame(maxWidth: 1180)
                } else {
                    VStack(spacing: 14) {
                        main
                        BlocksView(blocks: live.recap ?? [])
                    }
                    .frame(maxWidth: 720)
                }
            }
            .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 20)
            .frame(maxWidth: .infinity)
            .id("cima")
        }
    }

    @ViewBuilder private var main: some View {
        LiveStatus(live: live)
        if !notices.isEmpty { BlocksView(blocks: notices) }
        if let setup = live.setup { SetupView(setup: setup, undo: live.undo) }
        if let point = live.point { PointView(point: point) }
        controls
    }

    @ViewBuilder private var controls: some View {
        if let quick = live.quick { QuickNumbersView(quick: quick) }
        if let timeouts = live.timeouts {
            VStack(spacing: 8) {
                if let countdown = timeouts.countdown { CountdownRow(countdown: countdown) }   // prende il posto del tasto appena toccato: si vede subito
                HStack(spacing: 8) {
                    ForEach(Array(timeouts.buttons.enumerated()), id: \.offset) { _, item in
                        ItemButton(item: item) {
                            iconText("⏸ " + item.label, tint: Palette.ac).font(.jakarta(15, .semibold)).foregroundColor(Palette.tx)
                                .lineLimit(1).minimumScaleFactor(0.75)
                                .padding(.horizontal, 10).frame(maxWidth: .infinity, minHeight: Metric.regular)
                                .background(Palette.card, in: Capsule()).overlay(Capsule().strokeBorder(Palette.edge, lineWidth: 1))
                        }
                    }
                }
                if !timeouts.taken.isEmpty || timeouts.undo != nil {
                    HStack {
                        iconText("⏸ " + timeouts.taken.joined(separator: ", ")).font(.jakarta(13.5, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                        Spacer()
                        if let undo = timeouts.undo { ActionButton(item: undo, look: .link) }
                    }
                    .padding(.horizontal, 6)
                }
                if let limit = timeouts.limit {
                    HStack(spacing: 2) {
                        Text(limit.label).font(.jakarta(15, .semibold)).foregroundColor(Palette.tx).monospacedDigit()
                        Spacer()
                        StepKey(item: limit.less, symbol: "minus")
                        StepKey(item: limit.more, symbol: "plus")
                    }
                    .padding(.horizontal, 6)
                }
            }
        }
        if let target = live.target { TargetView(target: target) }
        if let edit = live.editLast { ActionButton(item: edit, look: .pill) }
        if let end = live.end {
            ItemButton(item: end) {
                Text(end.label).font(.jakarta(16, .semibold)).foregroundColor(Palette.loss)
                    .frame(maxWidth: .infinity, minHeight: Metric.main)
                    .background(Palette.lossFill.opacity(0.13), in: Capsule())
                    .overlay(Capsule().strokeBorder(Palette.loss.opacity(0.22), lineWidth: 1))
            }
        }
    }

    // MARK: azioni in basso (o di lato)

    private enum Dock { case bottom, side, short }

    private func dock(_ place: Dock, _ proxy: ScrollViewProxy) -> some View {
        VStack(spacing: 8) {
            if let setup = live.setup {
                VStack(spacing: 10) {
                    GuideView(guide: setup.guide) { section in
                        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.3)) { proxy.scrollTo(section, anchor: .top) }
                    }
                    ItemButton(item: setup.start, dimmed: 1) {
                        HStack(spacing: 10) {
                            if !setup.start.isOff { Image(systemName: "play.fill").font(.system(size: 15, weight: .bold)) }
                            Text(setup.start.label).font(.jakarta(17.5, .bold)).lineLimit(2).minimumScaleFactor(0.75).multilineTextAlignment(.center)
                        }
                        .foregroundColor(setup.start.isOff ? Palette.tx.opacity(0.75) : .white)
                        .padding(.horizontal, 16)
                        .frame(maxWidth: .infinity, minHeight: Metric.main)
                        .background { if setup.start.isOff { Capsule().fill(Palette.fill) } else { Capsule().fill(AccentFill.gradient) } }
                    }
                    if setup.title == nil, let undo = live.undo { UndoButton(item: undo) }   // dalla seconda meta sta nella scheda «Meta N»
                }
                .padding(8)
                .floatingGlass(RoundedRectangle(cornerRadius: 34, style: .continuous))
                .animation(.easeOut(duration: 0.18), value: setup.start.isOff)
            }
            if let point = live.point {
                VStack(spacing: 8) {
                    NowLine(point: point)
                    if let pull = point.pull {
                        HStack(spacing: 8) {
                            ItemButton(item: pull) { GameKey(item: pull, symbol: "opticaldisc.fill", fill: Palette.lime, ink: Palette.limeInk) }
                            if let skip = point.skip {
                                ItemButton(item: skip) {
                                    Text(skip.label).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx).lineLimit(1)
                                        .padding(.horizontal, 18).frame(maxHeight: .infinity).frame(minHeight: Metric.main)
                                        .background(Palette.fill, in: Capsule())
                                }
                                .accessibilityLabel("Salta il pull: il gioco è già ripartito")
                            }
                        }
                        .fixedSize(horizontal: false, vertical: true)
                    } else {
                        let keys = shown(point)
                        EvenGrid(items: keys, columns: place == .side ? 1 : 2, stretchLast: false) { item in
                            let style = GameKey.style(item)
                            ItemButton(item: item, dimmed: 0.3) { GameKey(item: item, symbol: style.symbol, fill: style.fill, ink: style.ink, tall: place == .side) }
                        }
                    }
                    if let undo = live.undo { UndoButton(item: undo) }
                }
                .padding(8)
                .floatingGlass(RoundedRectangle(cornerRadius: 34, style: .continuous))
            }
        }
        .padding(.horizontal, 12).padding(.top, 6).padding(.bottom, 8)
        .frame(maxWidth: 560).frame(maxWidth: .infinity)
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
    }

    /// In registrazione avanzata il campo ha bisogno di spazio: si vedono solo le azioni possibili in quel momento.
    private func shown(_ point: LiveModel.Point) -> [ActionItem] {
        let possible = point.main.filter { !$0.isOff }
        return point.advanced && !possible.isEmpty ? possible : point.main
    }

}

/// «Annulla · Goal #5»: dice che cosa toglie.
private struct UndoButton: View {
    let item: ActionItem

    var body: some View {
        let parts = item.label.components(separatedBy: " · ")
        ItemButton(item: item) {
            HStack(spacing: 7) {
                Image(systemName: "arrow.uturn.backward").font(.system(size: 14, weight: .bold)).foregroundColor(Palette.ac)
                Text(parts[0]).font(.jakarta(15, .semibold)).foregroundColor(Palette.tx)
                if parts.count > 1 { iconText(parts.dropFirst().joined(separator: " · ")).font(.jakarta(14, .medium)).foregroundColor(Palette.mu).lineLimit(1) }
            }
            .padding(.horizontal, 14)
            .frame(maxWidth: .infinity, minHeight: Metric.small)
            .background(Palette.fill.opacity(0.75), in: Capsule())
        }
    }
}

/// Il conto dopo un timeout: scorre da solo e alla fine vibra una volta.
private struct CountdownRow: View {
    @EnvironmentObject private var model: AppModel
    let countdown: LiveModel.Countdown
    @State private var over = false

    private var start: Date { Date(timeIntervalSince1970: countdown.start / 1000) }
    private var end: Date { Date(timeIntervalSince1970: countdown.end / 1000) }

    var body: some View {
        HStack(spacing: 6) {
            VStack(alignment: .leading, spacing: 0) {
                Text(countdown.label).font(.jakarta(13, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                if over { Text("Tempo finito").font(.jakarta(17, .bold)).foregroundColor(Palette.loss) }
                else { Text(timerInterval: start...max(start, end), countsDown: true).font(.jakarta(26, .bold, relativeTo: .title2)).monospacedDigit().foregroundColor(Palette.tx) }
            }
            .accessibilityElement(children: .combine)
            Spacer(minLength: 4)
            step(countdown.less, "−15")
            step(countdown.more, "+15")
            ItemButton(item: countdown.close) {
                Image(systemName: "xmark").font(.system(size: 14, weight: .bold)).foregroundColor(Palette.mu).frame(width: 44, height: 44)
            }
            .accessibilityLabel(countdown.close.label)
        }
        .padding(.leading, 16).padding(.trailing, 6).padding(.vertical, 7)
        .background(Palette.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Palette.edge, lineWidth: 1))
        .task(id: countdown.end) {
            let left = end.timeIntervalSinceNow
            over = left <= 0
            guard left > 0 else { return }
            try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000))
            guard !Task.isCancelled else { return }
            over = true
            model.haptic("warning")
            UIAccessibility.post(notification: .announcement, argument: "Tempo del timeout finito")
        }
    }

    private func step(_ item: ActionItem, _ text: String) -> some View {
        ItemButton(item: item) {
            Text(text).font(.jakarta(15, .semibold)).monospacedDigit().foregroundColor(Palette.ac)
                .frame(width: 50, height: Metric.regular).background(Palette.fill, in: Capsule())
        }
        .accessibilityLabel(item.label)
    }
}

private struct StepKey: View {
    let item: ActionItem
    let symbol: String

    var body: some View {
        ItemButton(item: item) {
            Image(systemName: symbol).font(.system(size: 15, weight: .semibold)).foregroundColor(Palette.ac)
                .frame(width: 48, height: Metric.regular).background(Palette.fill, in: Capsule())
        }
        .accessibilityLabel(item.label)
    }
}

/// Una riga chiusa che dice già l'essenziale; si apre con un tocco.
private struct FoldRow<Content: View>: View {
    let summary: String
    let open: Bool
    let toggle: ActionItem
    @ViewBuilder let content: () -> Content

    var body: some View {
        Card(padding: 0, spacing: 0) {
            ItemButton(item: toggle) {
                HStack(spacing: 8) {
                    Text(summary).font(.jakarta(15, .semibold)).monospacedDigit().foregroundColor(Palette.tx)
                        .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 4)
                    Image(systemName: "chevron.down").font(.system(size: 13, weight: .semibold)).foregroundColor(Palette.mu).rotationEffect(.degrees(open ? 180 : 0))
                }
                .padding(.horizontal, 16).frame(maxWidth: .infinity, minHeight: Metric.regular).contentShape(Rectangle())
            }
            .accessibilityLabel(toggle.label + ": " + summary)
            .accessibilityValue(open ? "Aperto" : "Chiuso")
            if open { VStack(alignment: .leading, spacing: 10) { content() }.padding(.horizontal, 16).padding(.bottom, 14) }
        }
    }
}

private struct QuickNumbersView: View {
    let quick: LiveModel.QuickNumbers

    var body: some View {
        FoldRow(summary: quick.summary, open: quick.open, toggle: quick.toggle) {
            TilesView(tiles: TilesBlock(style: "mini", columns: 2, items: quick.rows.map { TileItem(label: $0.label, value: $0.value, sub: $0.note, kind: $0.kind) }))
        }
    }
}

private struct TargetView: View {
    let target: LiveModel.Target

    var body: some View {
        FoldRow(summary: target.summary, open: target.open, toggle: target.toggle) {
            ForEach(Array(target.steps.enumerated()), id: \.offset) { _, step in
                HStack(spacing: 2) {
                    Text(step.label).font(.jakarta(15, .semibold)).monospacedDigit().foregroundColor(Palette.tx)
                    Spacer()
                    StepKey(item: step.less, symbol: "minus")
                    StepKey(item: step.more, symbol: "plus")
                }
            }
            if !target.caps.isEmpty {
                HStack(spacing: 8) { ForEach(Array(target.caps.enumerated()), id: \.offset) { ActionButton(item: $0.element, look: .pill) } }
            }
            Text(target.note).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// Un tasto di gioco grande e colorato.
private struct GameKey: View {
    @ScaledMetric(relativeTo: .body) private var height = Metric.main
    let item: ActionItem
    let symbol: String
    let fill: Color
    let ink: Color
    var tall = false

    var body: some View {
        HStack(spacing: 9) {
            Image(systemName: symbol).font(.system(size: 18, weight: .bold))
            Text(IconText.spoken(item.label)).font(.jakarta(17, .bold)).lineLimit(1).minimumScaleFactor(0.7)
        }
        .foregroundColor(ink)
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity, minHeight: tall ? height * 1.5 : height)
        .background {
            let shape = RoundedRectangle(cornerRadius: 28, style: .continuous)
            shape.fill(fill)
            shape.fill(LinearGradient(colors: [.white.opacity(0.22), .clear], startPoint: .top, endPoint: .center))
        }
    }

    /// Il colore dice se è un bene o un male per noi: con il disco agli avversari il tasto del turnover diventa «Loro errore», ed è verde.
    static func style(_ item: ActionItem) -> (symbol: String, fill: Color, ink: Color) {
        switch item.a {
        case "goal": return ("target", Palette.lime, Palette.limeInk)
        case "to" where item.label != "Turnover": return ("arrow.clockwise", Palette.winFill, .white)
        case "to": return ("arrow.clockwise", Palette.turnover, Palette.turnoverInk)
        case "def": return ("shield.fill", Palette.defence, .white)
        default: return ("xmark.circle.fill", Palette.conceded, .white)
        }
    }
}

/// Che cosa si può segnare adesso, con il colore di chi ha il disco.
private struct NowLine: View {
    let point: LiveModel.Point

    var body: some View {
        HStack(spacing: 7) {
            Image(systemName: "opticaldisc.fill").font(.system(size: 13, weight: .bold))
                .foregroundColor(point.possession == "us" ? Palette.ac : point.possession == "them" ? Palette.loss : Palette.mu)
            Text(point.hint).font(.jakarta(13.5, .semibold, relativeTo: .footnote)).foregroundColor(Palette.tx).lineLimit(1).minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity).padding(.horizontal, 10).padding(.top, 4)
        .accessibilityElement(children: .combine)
    }
}

/// La guida sopra «Inizia meta»: come si parte, i posti pieni e vuoti della linea; finché manca qualcuno le scorciatoie
/// alle altre linee (che possono essere più in basso), a linea completa i nomi di chi gioca.
private struct GuideView: View {
    let guide: LiveModel.Guide
    let show: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                type
                ForEach(Array(guide.slots.enumerated()), id: \.offset) { _, slot in slotView(slot) }
                Spacer(minLength: 0)
            }
            .lineLimit(1).minimumScaleFactor(0.7)
            Group {
                if guide.full || guide.groups.isEmpty {
                    Text(guide.names.isEmpty ? "Tocca i nomi di chi gioca" : guide.names.joined(separator: " · "))
                        .font(.jakarta(13.5, guide.names.isEmpty ? .medium : .semibold, relativeTo: .footnote))
                        .foregroundColor(guide.names.isEmpty ? Palette.mu : Palette.tx).lineLimit(1).truncationMode(.tail)
                } else {
                    HStack(spacing: 6) { ForEach(Array(guide.groups.enumerated()), id: \.offset) { _, group in groupKey(group) } }
                }
            }
            .frame(maxWidth: .infinity, minHeight: 34, alignment: .leading)
        }
        .padding(.horizontal, 6).padding(.top, 4)
    }

    private var type: some View {
        let look: (symbol: String, text: String, fill: Color, ink: Color)
        switch guide.type {
        case "O": look = ("arrow.right", "Attacco", Palette.acFill, .white)
        case "D": look = ("shield.fill", "Difesa", Palette.defence, .white)
        default: look = ("questionmark", "Attacco o difesa?", Palette.turnover, Palette.turnoverInk)
        }
        return HStack(spacing: 5) {
            Image(systemName: look.symbol).font(.system(size: 11, weight: .heavy))
            Text(look.text).font(.jakarta(13, .bold, relativeTo: .footnote))
        }
        .foregroundColor(look.ink)
        .padding(.horizontal, 11).frame(minHeight: 28)
        .background(look.fill, in: Capsule())
        .accessibilityElement(children: .combine)
    }

    private func slotView(_ slot: LiveModel.Guide.Slot) -> some View {
        HStack(spacing: 5) {
            if !slot.label.isEmpty { Text(slot.label).font(.jakarta(13, .semibold, relativeTo: .footnote)).foregroundColor(Palette.mu) }
            // oltre dieci i pallini non si contano a occhio: basta il numero
            if slot.of <= 10 {
                HStack(spacing: 3) {
                    ForEach(0..<max(slot.n, slot.of), id: \.self) { index in
                        dot(filled: index < slot.n, extra: index >= slot.of)
                    }
                }
            }
            Text("\(slot.n)/\(slot.of)").font(.jakarta(14, .bold, relativeTo: .footnote)).monospacedDigit()
                .foregroundColor(countColor(slot))
        }
        .animation(.easeOut(duration: 0.18), value: slot.n)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(slot.label.isEmpty ? "Giocatori" : slot.label): \(slot.n) scelti su \(slot.of)")
    }

    @ViewBuilder private func dot(filled: Bool, extra: Bool) -> some View {
        if filled {
            Circle().fill(extra ? Palette.loss : Palette.ac).frame(width: 9, height: 9)
        } else {
            Circle().strokeBorder(Palette.to, lineWidth: 1.5).frame(width: 9, height: 9)
        }
    }

    private func countColor(_ slot: LiveModel.Guide.Slot) -> Color {
        if slot.n == slot.of { return Palette.ac }
        return slot.n > slot.of ? Palette.loss : Palette.to
    }

    private func groupKey(_ group: LiveModel.Guide.Group) -> some View {
        Button { show(group.show.v ?? "") } label: {
            HStack(spacing: 5) {
                Circle().fill(LineLook.color(group.kind)).frame(width: 7, height: 7)
                Text(group.label).font(.jakarta(13, .semibold, relativeTo: .footnote)).foregroundColor(Palette.mu)
                Text("\(group.n)").font(.jakarta(13.5, .bold, relativeTo: .footnote)).monospacedDigit().foregroundColor(group.n > 0 ? Palette.tx : Palette.mu)
            }
            .lineLimit(1).minimumScaleFactor(0.75)
            .padding(.horizontal, 8)
            .frame(maxWidth: .infinity, minHeight: 34)
            .background(Palette.fill, in: Capsule())
            .contentShape(Rectangle().inset(by: -5))
        }
        .buttonStyle(PressStyle())
        .accessibilityLabel("\(group.show.label): \(group.n) scelti su \(group.of)")
    }
}

/// Le linee si riconoscono dal colore: attacco verde, difesa blu.
private enum LineLook {
    static func color(_ line: String?) -> Color {
        switch line {
        case "O"?, "M"?: return Palette.ac
        case "D"?, "F"?: return Palette.df
        default: return Palette.mu
        }
    }
}

/// Nome, contesto e tempi: il punteggio sta nella barra in alto, sempre visibile.
private struct LiveStatus: View {
    let live: LiveModel

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(live.name ?? "").font(.jakarta(24, .bold, relativeTo: .title2)).kerning(-0.6).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
            if let info = live.info, !info.isEmpty {
                iconText(info.joined(separator: " · ")).font(.jakarta(13.5, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                    .accessibilityLabel(info.map(IconText.spoken).joined(separator: ", "))
            }
            FlowLayout(spacing: 6) {
                HStack(spacing: 6) {
                    if live.startedAt != nil { LiveDot(color: Palette.ac) }
                    Text(live.status ?? "").foregroundColor(live.startedAt == nil ? Palette.mu : Palette.ac)
                }
                .modifier(StatusChip())
                if let start = live.startedAt {
                    Clock(symbol: "stopwatch", start: start, fallback: live.duration, label: "Durata della partita")
                    if let point = live.point?.startedAt { Clock(symbol: "flag.fill", start: point, fallback: live.pointDuration, label: "Durata della meta in corso") }
                }
                HStack(spacing: 5) { Text("a \(live.cap ?? 15)") }.modifier(StatusChip()).accessibilityLabel("Si gioca a \(live.cap ?? 15)")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 2)
    }
}

private struct StatusChip: ViewModifier {
    func body(content: Content) -> some View {
        content.font(.jakarta(13.5, .semibold, relativeTo: .footnote)).monospacedDigit().foregroundColor(Palette.mu)
            .padding(.horizontal, 11).frame(minHeight: 30)
            .background(Palette.card, in: Capsule()).overlay(Capsule().strokeBorder(Palette.edge, lineWidth: 1))
    }
}

/// Un cronometro che va avanti da solo. Dopo mezza giornata (partita dimenticata aperta) resta il testo del motore.
private struct Clock: View {
    let symbol: String
    let start: Double
    let fallback: String?
    let label: String

    var body: some View {
        HStack(spacing: 5) {
            Image(systemName: symbol).font(.system(size: 11, weight: .bold)).foregroundColor(Palette.ac)
            elapsedText(since: start, fallback: fallback)
        }
        .modifier(StatusChip())
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label)
    }
}

// MARK: prima della meta

private struct SetupView: View {
    let setup: LiveModel.Setup
    let undo: ActionItem?

    var body: some View {
        if let ready = setup.ready {
            Card(tone: ready.ok ? .win : .warn, padding: 16, spacing: 0) {
                HStack(alignment: .top, spacing: 13) {
                    Image(systemName: ready.ok ? "checkmark" : "person.2.fill").font(.system(size: 15, weight: .bold)).foregroundColor(.white)
                        .frame(width: 36, height: 36).background(ready.ok ? Palette.winFill : Palette.turnover, in: Circle())
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(ready.title).font(.jakarta(17, .bold)).foregroundColor(Palette.tx)
                        iconText(ready.detail).font(.jakarta(14, relativeTo: .subheadline)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
        }
        if let title = setup.title { next(title) } else { first }
        if !setup.mixed.isEmpty { BlocksView(blocks: setup.mixed) }

        VStack(alignment: .leading, spacing: 8) {
            if setup.title == nil {
                HStack {
                    Text("Chi gioca nella prima meta?").font(.jakarta(20, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                    Spacer()
                }
                .padding(.horizontal, 4)
            }
            if let message = setup.message { iconText("⚠ " + message).font(.jakarta(14.5, .semibold)).foregroundColor(Palette.loss) }
            if !setup.quick.isEmpty {
                SideScroll {
                    HStack(spacing: 6) { ForEach(Array(setup.quick.enumerated()), id: \.offset) { ActionButton(item: $0.element, look: $0.element.on == nil ? .small : .chip) } }
                }
            }
            ForEach(Array(setup.sections.enumerated()), id: \.offset) { index, section in
                VStack(alignment: .leading, spacing: 5) {
                    if !section.title.isEmpty {
                        let chosen = section.players.filter(\.selected).count
                        HStack(spacing: 7) {
                            Circle().fill(LineLook.color(section.line)).frame(width: 8, height: 8).accessibilityHidden(true)
                            Text(section.title).font(.jakarta(14, .semibold, relativeTo: .footnote)).foregroundColor(Palette.mu)
                            Spacer(minLength: 4)
                            if chosen > 0 { Text(chosen == 1 ? "1 scelto" : "\(chosen) scelti").font(.jakarta(13, .bold, relativeTo: .footnote)).monospacedDigit().foregroundColor(Palette.ac) }
                        }
                        .padding(.horizontal, 4).padding(.top, 4)
                        .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
                    }
                    PlayerGrid(players: section.players, total: setup.played ?? 0)
                }
                .id("ls\(index)")
            }
        }
    }

    /// Dalla seconda meta come si riparte è già deciso: poche righe, poi subito i giocatori.
    private func next(_ title: String) -> some View {
        Card(padding: 14, spacing: 8) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.jakarta(19, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                    if let note = setup.note { iconText(note).font(.jakarta(13.5, relativeTo: .footnote)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true) }
                    if let ratio = setup.ratio { quota(ratio) }
                }
                Spacer(minLength: 0)
            }
            if setup.capReached { iconText("⚠ Punteggio massimo \(setup.cap) raggiunto").font(.jakarta(15, .semibold)).foregroundColor(Palette.loss) }
            HStack(spacing: 8) {
                if let undo { UndoButton(item: undo) }
                if let half = setup.half {
                    ItemButton(item: half) {
                        Text(half.label).font(.jakarta(14, .semibold)).foregroundColor(Palette.tx).lineLimit(1)
                            .padding(.horizontal, 14).frame(minHeight: Metric.small).background(Palette.fill, in: Capsule())
                    }
                    .fixedSize()
                }
            }
        }
    }

    private func quota(_ ratio: LiveModel.Ratio) -> some View {
        ratio.parts.reduce(Text(ratio.majority).foregroundColor(Palette.mu)) { text, part in
            text + Text(" · ").foregroundColor(Palette.mu) + Text(part.label).fontWeight(.semibold).foregroundColor(part.ok ? Palette.ac : Palette.tx)
        }
        .font(.jakarta(13.5, relativeTo: .footnote)).monospacedDigit().fixedSize(horizontal: false, vertical: true)
    }

    private var first: some View {
        Card {
            Text("Inizio partita: si parte in").font(.jakarta(17.5, .bold, relativeTo: .headline)).kerning(-0.3)
                .foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
            HStack(spacing: 8) {
                ForEach(Array(setup.types.enumerated()), id: \.offset) { _, item in TypeKey(item: item) }
            }
            if let note = setup.note { iconText(note).font(.jakarta(14, relativeTo: .subheadline)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true) }
            if setup.capReached { iconText("⚠ Punteggio massimo \(setup.cap) raggiunto").font(.jakarta(15, .semibold)).foregroundColor(Palette.loss) }
        }
    }
}

private struct TypeKey: View {
    let item: ActionItem

    var body: some View {
        let attack = item.v == "O", color = attack ? Palette.acFill : Palette.defence
        let shape = Capsule()
        ItemButton(item: item, dimmed: 0.4) {
            HStack(spacing: 9) {
                Image(systemName: attack ? "arrow.right" : "shield.fill").font(.system(size: 16, weight: .bold)).foregroundColor(item.isOn ? .white : color)
                Text(IconText.spoken(item.label)).font(.jakarta(16.5, .bold)).foregroundColor(item.isOn ? .white : Palette.tx)
            }
            .frame(maxWidth: .infinity, minHeight: Metric.main)
            .background { if item.isOn { shape.fill(color.gradient) } else { shape.fill(Palette.fill) } }
            .overlay(shape.strokeBorder(item.isOn ? Color.white.opacity(0.16) : Palette.edge, lineWidth: 1))
        }
        .animation(.easeOut(duration: 0.18), value: item.isOn)
    }
}

private struct PlayerGrid: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var verticalSize
    @Environment(\.dynamicTypeSize) private var typeSize
    let players: [LiveModel.Player]
    let total: Int

    /// Tre colonne sul telefono (14 giocatori senza scorrere); con il testo ingrandito due, così i nomi restano interi.
    private var columns: Int { sizeClass == .regular && verticalSize != .compact ? 4 : typeSize > .xLarge ? 2 : 3 }

    var body: some View {
        EvenGrid(items: players, columns: columns, spacing: 6, stretchLast: false) { PlayerTile(player: $0, total: total) }
    }
}

private struct PlayerTile: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.fieldHighContrast) private var highContrast
    let player: LiveModel.Player
    let total: Int

    private var role: (name: String, color: Color)? {
        player.role == "H" ? ("Handler", Palette.df) : player.role == "C" ? ("Cutter", Palette.to) : nil
    }
    private var spoken: String {
        var text = player.name
        if let number = player.num { text += ", numero \(number)" }
        if let role { text += ", " + role.name }
        if let fresh = player.fresh { text += ", " + fresh }
        return total > 0 ? text + ", \(player.played) su \(metas(total))" : text
    }

    var body: some View {
        let on = player.selected
        let shape = RoundedRectangle(cornerRadius: Metric.tile, style: .continuous)
        Button {
            model.act("tog", player.id)
        } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(player.name).font(.jakarta(15.5, .bold)).foregroundColor(on ? .white : Palette.tx).lineLimit(1).minimumScaleFactor(0.75)
                if hasDetail { detail(on: on).font(.jakarta(13, .medium, relativeTo: .caption)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.75) }
            }
            .padding(.horizontal, 9).padding(.vertical, 5)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .background { if on { shape.fill(AccentFill.gradient) } else { shape.fill(Palette.card) } }
            .overlay(shape.strokeBorder(on ? Color.white.opacity(0.18) : highContrast ? Palette.sep : Palette.edge, lineWidth: 1))
            .opacity(player.dimmed ? 0.4 : 1)
            .contentShape(shape)
        }
        .buttonStyle(PressStyle(scale: 0.96))
        .animation(.spring(response: 0.28, dampingFraction: 0.75), value: on)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }

    /// Senza numero, ruolo e mete giocate c'è solo il nome, al centro della casella.
    private var hasDetail: Bool { player.num != nil || player.fresh != nil || role != nil }

    private func detail(on: Bool) -> Text {
        let number = player.num.map { "#\($0)  " } ?? ""
        let state = player.fresh ?? role?.name ?? ""
        return Text(number).fontWeight(.bold).foregroundColor(on ? .white : role?.color ?? Palette.tx)
            + Text(state).fontWeight(player.tired == true ? .bold : .medium).foregroundColor(on ? .white : player.tired == true ? Palette.to : Palette.mu)
    }
}

// MARK: durante la meta

private struct PointView: View {
    let point: LiveModel.Point

    var body: some View {
        Card(tone: point.possession == "them" ? .loss : .plain) {
            HStack(alignment: .center) {
                (Text("Meta \(point.number)  ") + iconText(point.type, tint: point.type.contains("Difesa") ? Palette.df : Palette.ac))
                    .font(.jakarta(20, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx)
                    .accessibilityLabel("Meta \(point.number), \(IconText.spoken(point.type))").accessibilityAddTraits(.isHeader)
                Spacer(minLength: 6)
                Pill(text: point.possession == "pull" ? "Pull da fare" : point.possession == "us" ? "🥏 Disco nostro" : "🥏 Disco avversario",
                     fill: point.possession == "them" ? Palette.lossFill.opacity(0.18) : point.possession == "pull" ? Palette.fill : Palette.acFill.opacity(0.18),
                     ink: point.possession == "them" ? Palette.loss : point.possession == "pull" ? Palette.tx : Palette.ac)
            }
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(point.zone).font(.jakarta(14, .medium, relativeTo: .subheadline)).foregroundColor(Palette.mu)
                    Text(point.turnovers == 1 ? "1 turnover in questa meta" : "\(point.turnovers) turnover in questa meta")
                        .font(.jakarta(13, point.turnovers > 0 ? .bold : .regular, relativeTo: .footnote)).foregroundColor(point.turnovers > 0 ? Palette.to : Palette.mu)
                }
                Spacer()
                SegmentedBar(items: point.zoneButtons, fits: true)
            }
            HStack(spacing: 8) {
                ForEach(Array(point.extra.enumerated()), id: \.offset) { _, item in
                    ItemButton(item: item) {
                        HStack(spacing: 6) {
                            Image(systemName: item.a == "inj" ? "cross.case.fill" : "pencil").font(.system(size: 14, weight: .semibold))
                                .foregroundColor(item.a == "inj" ? Palette.loss : Palette.ac)
                            Text(item.label).font(.jakarta(14, .semibold, relativeTo: .subheadline)).foregroundColor(Palette.tx).lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .padding(.horizontal, 8)
                        .frame(maxWidth: .infinity, minHeight: Metric.regular)
                        .background(Palette.fill, in: Capsule())
                    }
                    .accessibilityLabel(item.a == "inj" ? item.label : "Modifica la \(item.label.lowercased())")
                }
            }
        }
        // registrazione avanzata: campo toccabile, passaggi e comandi, gli stessi della PWA
        if !point.panel.isEmpty { BlocksView(blocks: point.panel) }
        if !point.events.isEmpty {
            Card(padding: 16, spacing: 4) {
                ForEach(Array(point.events.enumerated()), id: \.offset) { _, event in
                    HStack(spacing: 8) {
                        EventLine(text: event.text)
                        if let edit = event.edit {
                            ItemButton(item: edit) {
                                Image(systemName: "pencil").font(.system(size: 14, weight: .semibold)).foregroundColor(Palette.ac)
                                    .frame(width: Metric.small, height: Metric.small).background(Palette.fill, in: Circle())
                            }
                        }
                    }
                    .frame(minHeight: 40)
                }
            }
        }
        Card {
            iconText("In campo · tocca un nome per ⭐ / 💀").font(.jakarta(14, .semibold, relativeTo: .subheadline)).foregroundColor(Palette.mu)
            FlowLayout {
                ForEach(point.players) { player in
                    ItemButton(item: player.action) {
                        iconText(([player.name] + marks(player)).joined(separator: " ")).font(.jakarta(15, .semibold)).foregroundColor(Palette.tx)
                            .padding(.horizontal, 14).frame(minHeight: Metric.small)
                            .background(Palette.fill, in: Capsule())
                            .overlay(Capsule().strokeBorder(player.injured ? Palette.loss.opacity(0.5) : Palette.edge, lineWidth: 1))
                    }
                }
            }
        }
    }

    private func marks(_ player: LiveModel.OnField) -> [String] {
        var parts: [String] = []
        if player.injured { parts.append("🩹") }
        if player.stars > 0 { parts.append("⭐\(player.stars)") }
        if player.skulls > 0 { parts.append("💀\(player.skulls)") }
        if player.turnovers > 0 { parts.append("↻\(player.turnovers)") }
        return parts
    }
}

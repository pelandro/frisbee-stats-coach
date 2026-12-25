import SwiftUI
import UltimateCore

/// Schermata «Partite». Su iPhone è una lista di iOS (si scorre una partita di lato per eliminarla), su iPad e con l'iPhone di lato le partite stanno su due colonne.
struct HomeView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var verticalSize
    let home: HomeModel
    let notices: [Block]

    var body: some View {
        if sizeClass == .regular || verticalSize == .compact {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    PageTitle().padding(.bottom, -8)
                    top
                    events
                    if !home.games.isEmpty {
                        SectionTitle(text: gamesTitle)
                        EvenGrid(items: home.games, columns: 2, spacing: 14, stretchLast: false) { GameCard(game: $0) }
                    }
                    footer
                }
                .padding(.horizontal, 24).padding(.bottom, 24)
                .frame(maxWidth: 940).frame(maxWidth: .infinity)
            }
        } else {
            List {
                Group {
                    top
                    events
                    if !home.games.isEmpty {
                        SectionTitle(text: gamesTitle)
                        ForEach(home.games) { GameCard(game: $0).modifier(GameSwipe(game: $0)) }
                    }
                    footer
                }
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
                .listRowInsets(EdgeInsets(top: 6, leading: 16, bottom: 6, trailing: 16))
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .environment(\.defaultMinListRowHeight, 0)
        }
    }

    private var gamesTitle: String { home.events.isEmpty ? "Partite" : "Senza evento" }

    @ViewBuilder private var top: some View {
        VStack(alignment: .leading, spacing: 4) {
            iconText(home.status).font(.jakarta(14, .medium, relativeTo: .footnote)).foregroundColor(home.statusBad ? Palette.loss : Palette.mu)
                .accessibilityLabel(IconText.spoken(home.status))
            if let account = home.account { iconText("👤 " + account).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
        }
        .padding(.horizontal, 4)
        if !notices.isEmpty { BlocksView(blocks: notices) }
        if let live = home.live { PinnedGame(game: live) }
        if let season = home.season { SeasonStrip(season: season) }
        if let welcome = home.welcome { WelcomeCard(welcome: welcome, players: home.players) }
        if let create = home.create {
            ItemButton(item: create) {
                iconText("＋ " + create.label).font(.jakarta(17.5, .bold)).foregroundColor(.white)
                    .frame(maxWidth: .infinity, minHeight: Metric.main)
                    .background(AccentFill.gradient, in: Capsule())
                    .overlay(Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1))
                    .shadow(color: Palette.acFill.opacity(0.35), radius: 12, y: 6)
            }
            .padding(.top, 2)
        }
    }

    @ViewBuilder private var events: some View {
        if home.events.isEmpty {
            if home.welcome == nil { ActionButton(item: home.newEvent, look: .small).frame(maxWidth: .infinity, alignment: .leading) }
        } else {
            HStack(alignment: .center) {
                SectionTitle(text: "Eventi")
                Spacer()
                ItemButton(item: home.newEvent) {
                    iconText("＋ " + home.newEvent.label, tint: Palette.ac).font(.jakarta(14, .semibold, relativeTo: .subheadline)).foregroundColor(Palette.tx)
                        .padding(.horizontal, 14).frame(minHeight: Metric.small)
                        .background(Palette.card, in: Capsule()).overlay(Capsule().strokeBorder(Palette.edge, lineWidth: 1))
                }
                .padding(.top, 12)
            }
            Card(padding: 0, spacing: 0) {
                ForEach(Array(home.events.enumerated()), id: \.element.id) { index, event in
                    if index > 0 { Separator(inset: 72) }
                    EventRow(event: event)
                }
            }
        }
    }

    private var footer: some View {
        VStack(spacing: 6) {
            if home.welcome != nil { ActionButton(item: home.newEvent, look: .link) }
            ActionButton(item: home.importPDF, look: .link)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 10)
    }
}

struct SectionTitle: View {
    let text: String
    var body: some View {
        iconText(text, tint: Palette.ac).font(.jakarta(20, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx)
            .padding(.horizontal, 4).padding(.top, 14)
            .accessibilityAddTraits(.isHeader)
    }
}

private struct WelcomeCard: View {
    let welcome: HomeModel.Welcome
    let players: Int

    var body: some View {
        Card(tone: .win, padding: 24, spacing: 18) {
            Image(systemName: "opticaldisc.fill").font(.system(size: 34, weight: .semibold)).foregroundColor(.white)
                .frame(width: 76, height: 76).background(AccentFill.gradient, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
                .shadow(color: Palette.acFill.opacity(0.4), radius: 14, y: 7)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text(welcome.title).font(.jakarta(28, .bold, relativeTo: .title)).kerning(-0.8).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                Text("Registra le partite meta per meta e ottieni statistiche per giocatore, squadra, evento e avversario.")
                    .font(.jakarta(15.5)).foregroundColor(Palette.mu).lineSpacing(2)
            }
            .fixedSize(horizontal: false, vertical: true)
            StepList(steps: [("1", "Aggiungi i giocatori", players > 0 ? "\(players) in rosa" : "Nome e numero bastano", welcome.ready == true),
                             ("2", "Crea la partita", "Avversario e formato", false),
                             ("3", "Registra le mete", "Goal, turnover, difese: un tocco per volta", false)])
            ActionButton(item: welcome.action, look: .big)
        }
    }
}

private struct EventRow: View {
    @EnvironmentObject private var model: AppModel
    let event: EventSummary

    private var results: String {
        guard let games = event.games, games > 0 else { return "Nessuna partita" }
        return [games == 1 ? "1 partita" : "\(games) partite", event.record].filter { !$0.isEmpty }.joined(separator: " · ")
    }
    private var tags: String { (event.tags ?? []).filter { !$0.isEmpty }.joined(separator: " · ") }

    var body: some View {
        Button {
            if let open = event.open { model.tap(open) }
        } label: {
            HStack(spacing: 14) {
                Image(systemName: "trophy.fill").font(.system(size: 17, weight: .semibold)).foregroundColor(.white)
                    .frame(width: 42, height: 42)
                    .background((Palette.hex(event.color) ?? Palette.acFill).gradient, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text(event.name).font(.jakarta(16.5, .semibold)).foregroundColor(Palette.tx)
                    Text(results).font(.jakarta(13.5, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                    if !tags.isEmpty { Text(tags).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
                Chevron()
            }
            .padding(.horizontal, 16).padding(.vertical, 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.99))
        .accessibilityElement(children: .combine)
    }
}

// MARK: partite

/// La partita in corso, sempre in cima.
struct PinnedGame: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.verticalSizeClass) private var verticalSize
    let game: GameSummary

    /// iPhone di lato: lo schermo è basso, «Riprendi» va accanto e non sotto, dove finirebbe dietro la barra delle schede.
    private var low: Bool { verticalSize == .compact }

    var body: some View {
        Button {
            if let open = game.open { model.tap(open) }
        } label: {
            VStack(spacing: low ? 8 : 10) {
                HStack(spacing: 7) {
                    LiveDot(color: BoardLook.green)
                    Text("IN CORSO").font(.jakarta(12.5, .heavy, relativeTo: .caption)).kerning(0.8).foregroundColor(BoardLook.green)
                    Text(others).font(.jakarta(13, .medium, relativeTo: .caption)).foregroundColor(.white.opacity(0.62)).lineLimit(1)
                    Spacer(minLength: 4)
                    if let start = score.startedAt { BoardClock(start: start) }
                    if game.remove != nil { Color.clear.frame(width: Metric.small, height: 1) }
                }
                Text(game.name).font(.jakarta(21, .bold, relativeTo: .title3)).kerning(-0.4).lineLimit(1).minimumScaleFactor(0.75)
                    .frame(maxWidth: .infinity, alignment: .leading)
                HStack(alignment: .center, spacing: 8) {
                    BoardTeam(score: score, ours: true, size: low ? 42 : 50)
                    Spacer(minLength: 0)
                    VStack(spacing: 6) {
                        BoardStatus(score: score, size: 13.5)
                        BoardState(score: score)
                    }
                    .minimumScaleFactor(0.75)
                    Spacer(minLength: 0)
                    BoardTeam(score: score, ours: false, size: low ? 42 : 50)
                    if low { resume.frame(width: 170).padding(.leading, 16) }
                }
                BoardProgress(score: score)
                if !low { resume.padding(.top, 2) }
            }
            .foregroundColor(.white)
            .padding(low ? 14 : 18)
            .background(BoardBackground(side: score.side))
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.14), lineWidth: 1))
            .shadow(color: .black.opacity(0.22), radius: 16, y: 8)
        }
        .buttonStyle(PressStyle(scale: 0.985))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Partita in corso: \(game.name), noi \(game.us), loro \(game.them). \(IconText.spoken(detail))")
        .accessibilityHint("Riprende la partita")
        .accessibilityAddTraits(.isButton)
        .contextMenu { GameMenu(game: game) }
        .overlay(alignment: .topTrailing) {
            if game.remove != nil {
                Menu { GameMenu(game: game) } label: {
                    Image(systemName: "ellipsis").font(.system(size: 15, weight: .bold)).foregroundColor(.white)
                        .frame(width: Metric.small, height: Metric.small).background(.white.opacity(0.16), in: Circle()).touchArea()
                }
                .padding(8)
                .accessibilityLabel("Altre azioni per \(game.name)")
            }
        }
    }

    private var resume: some View {
        HStack(spacing: 7) {
            Image(systemName: "play.fill").font(.system(size: 13, weight: .bold))
            Text("Riprendi").font(.jakarta(16, .bold))
        }
        .foregroundColor(BoardLook.limeInk)
        .frame(maxWidth: .infinity, minHeight: Metric.regular).background(BoardLook.lime, in: Capsule())
    }

    private var detail: String { ([score.status, score.possession] + [others]).filter { !$0.isEmpty }.joined(separator: ", ") }
    private var others: String {
        guard let others = game.others, others > 0 else { return "" }
        return others == 1 ? "· un’altra aperta" : "· altre \(others) aperte"
    }
    /// Gli stessi dati del blocco schermo; per una partita ferma da ore resta ciò che dice la scheda.
    private var score: LiveScore {
        let now = game.now
        func date(_ value: Double?) -> Date? { value.map { Date(timeIntervalSince1970: $0 / 1000) } }
        return LiveScore(name: game.name, us: game.us, them: game.them, status: now?.status ?? "Meta \(game.point ?? 1)",
                         possession: now?.possession ?? "Da riprendere", side: now?.side ?? "line", attack: now?.attack, cap: now?.cap,
                         startedAt: now == nil ? nil : date(now?.startedAt), timeoutEnd: date(now?.timeoutEnd), last: now?.last)
    }
}

/// Come sta andando: vinte e perse, con le ultime partite.
private struct SeasonStrip: View {
    let season: HomeModel.Season

    var body: some View {
        Card(padding: 14) {
            HStack(spacing: 10) {
                Text(season.text).font(.jakarta(16, .bold)).monospacedDigit().foregroundColor(Palette.tx).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 4)
                HStack(spacing: 5) {
                    ForEach(Array(season.form.enumerated()), id: \.offset) { _, result in
                        Text(result == "w" ? "V" : result == "l" ? "P" : "N").font(.jakarta(12, .bold, relativeTo: .caption)).foregroundColor(.white)
                            .frame(width: 26, height: 26)
                            .background(result == "w" ? Palette.winFill : result == "l" ? Palette.lossFill : Color(uiColor: UIColor(hex: "#6b7280")), in: Circle())
                    }
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(season.text + ". Ultime partite: " + season.form.map { $0 == "w" ? "vinta" : $0 == "l" ? "persa" : "pari" }.joined(separator: ", "))
    }
}

/// Il puntino che pulsa accanto a «in corso».
struct LiveDot: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.fieldReducedEffects) private var reducedEffects
    @State private var on = false
    var color = Palette.live

    var body: some View {
        Circle().fill(color).frame(width: 8, height: 8)
            .background(Circle().fill(color.opacity(0.35)).scaleEffect(on ? 2.3 : 1).opacity(on ? 0 : 1))
            .onAppear {
                guard !reduceMotion, !reducedEffects else { return }
                withAnimation(.easeOut(duration: 1.5).repeatForever(autoreverses: false)) { on = true }
            }
            .accessibilityHidden(true)
    }
}

struct ScoreText: View {
    let us: Int
    let them: Int
    let size: CGFloat

    var body: some View {
        HStack(spacing: size * 0.18) {
            Text("\(us)").contentTransition(.numericText())
            Text("–").foregroundColor(Palette.mu)
            Text("\(them)").contentTransition(.numericText())
        }
        .font(.jakarta(size, .bold, relativeTo: .title)).kerning(-size * 0.03).monospacedDigit()
        .foregroundColor(Palette.tx)
        .lineLimit(1).fixedSize()
        .animation(.easeOut(duration: 0.25), value: us)
        .animation(.easeOut(duration: 0.25), value: them)
    }
}

struct GameCard: View {
    @EnvironmentObject private var model: AppModel
    let game: GameSummary

    var body: some View {
        Button {
            if let open = game.open { model.tap(open) }
        } label: {
            Card(tone: tone, padding: 14, spacing: 6) {
                HStack(spacing: 8) {
                    Text(game.name).font(.jakarta(17, .semibold)).kerning(-0.2).foregroundColor(Palette.tx).lineLimit(2).multilineTextAlignment(.leading)
                    Spacer(minLength: 8)
                    ScoreText(us: game.us, them: game.them, size: 25)
                    if game.remove != nil || game.detach != nil { Color.clear.frame(width: Metric.small, height: Metric.small) }
                }
                HStack(alignment: .center, spacing: 8) {
                    clock.font(.jakarta(13.5, .medium, relativeTo: .footnote)).monospacedDigit().foregroundColor(Palette.mu)
                        .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 4)
                    Pill(text: game.statusLabel, fill: pill.0, ink: pill.1, dot: game.status == "live")
                }
            }
        }
        .buttonStyle(PressStyle(scale: 0.985))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(game.name), \(game.statusLabel.lowercased()), noi \(game.us), loro \(game.them)")
        .accessibilityValue(IconText.spoken(meta))
        .accessibilityAddTraits(.isButton)
        .contextMenu { GameMenu(game: game) }
        // il menu ⋯ sta sopra la scheda: ha un tocco suo
        .overlay(alignment: .topTrailing) {
            if game.remove != nil || game.detach != nil {
                Menu { GameMenu(game: game) } label: {
                    Image(systemName: "ellipsis").font(.system(size: 15, weight: .bold)).foregroundColor(Palette.mu)
                        .frame(width: Metric.small, height: Metric.small).background(Palette.fill, in: Circle()).touchArea()
                }
                .padding(11)
                .accessibilityLabel("Altre azioni per \(game.name)")
            }
        }
    }

    private var meta: String {
        (game.meta + [game.points, game.duration.map { "⏱ " + $0 }].compactMap { $0 }).joined(separator: " · ")
    }
    private var clock: Text {
        guard game.startedAt != nil else { return iconText(meta) }
        return iconText((game.meta + [game.points].compactMap { $0 }).joined(separator: " · ") + " · ⏱ ") + elapsedText(since: game.startedAt, fallback: game.duration)
    }

    private var tone: CardTone {
        switch game.status {
        case "won": return .win
        case "lost": return .loss
        case "live": return .live
        default: return .plain
        }
    }

    private var pill: (Color, Color) {
        switch game.status {
        case "won", "ready": return (Palette.lime, Palette.limeInk)
        case "lost": return (Palette.lossFill, .white)
        case "live": return (Palette.liveFill, .white)
        default: return (Palette.fill, Palette.tx)
        }
    }
}

private struct GameMenu: View {
    @EnvironmentObject private var model: AppModel
    let game: GameSummary

    var body: some View {
        if let open = game.open { Button { model.tap(open) } label: { Label("Apri", systemImage: "arrow.up.forward.square") } }
        if let detach = game.detach { Button { model.tap(detach) } label: { Label(IconText.spoken(detach.label), systemImage: "minus.circle") } }
        if let remove = game.remove { Button(role: .destructive) { model.tap(remove) } label: { Label("Elimina partita", systemImage: "trash") } }
    }
}

private struct GameSwipe: ViewModifier {
    @EnvironmentObject private var model: AppModel
    let game: GameSummary

    func body(content: Content) -> some View {
        content.swipeActions(edge: .trailing, allowsFullSwipe: false) {
            if let remove = game.remove {
                Button(role: .destructive) { model.tap(remove) } label: { Label("Elimina", systemImage: "trash") }
            }
        }
    }
}

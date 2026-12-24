import SwiftUI
import UltimateCore

/// Una schermata descritta dal motore a componenti (piastrelle, recap, giocatori, sezioni…), disegnata con l'aspetto dell'app.
struct BlocksView: View {
    @Environment(\.depth) private var depth
    let blocks: [Block]
    var spacing: CGFloat? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: spacing ?? (depth == 0 ? 12 : 10)) {
            ForEach(Array(blocks.enumerated()), id: \.offset) { index, block in
                BlockView(block: block, first: index == 0)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct BlockView: View {
    @Environment(\.depth) private var depth
    let block: Block
    var first = false

    var body: some View {
        switch block {
        case .heading(let heading): HeadingView(heading: heading, first: first)
        case .text(let text): TextView(text: text)
        case .buttons(let style, let items): ButtonsView(style: style, items: items)
        case .groups(let groups): GroupsView(groups: groups)
        case .field(let field): AnyField(field: field)
        case .row(let blocks): RowView(blocks: blocks)
        case .table(let table): TableView(table: table)
        // `AnyView` interrompe la ricorsione dei tipi: un riquadro può contenere altri blocchi
        case .card(let card): AnyView(Card(tone: .init(card.tone)) { BlocksView(blocks: card.blocks) })
        case .section(let section): AnyView(SectionView(section: section).id(section.id ?? section.title))
        case .drawing(let drawing): DrawingView(drawing: drawing)
        case .tiles(let tiles): TilesView(tiles: tiles)
        case .pairs(let items): PairsView(items: items)
        case .list(let items): ListView(items: items)
        case .stepper(let stepper): StepperRow(block: stepper)
        case .recap(let recap): RecapView(recap: recap)
        case .banner(let banner): BannerView(banner: banner)
        case .player(let player): PlayerRow(player: player, first: first)
        case .entry(let entry): EntryRow(entry: entry, first: first)
        case .empty(let empty): EmptyStateView(empty: empty)
        case .steps(let steps): StepsView(steps: steps)
        case .zones(let zones): ZonesView(zones: zones)
        case .scale(let scale): ScaleView(scale: scale)
        case .legend(let items): LegendView(items: items)
        case .compare(let compare): CompareView(compare: compare)
        case .help(let help): HelpRow(help: help)
        case .hero(let hero): HeroView(hero: hero)
        case .lineup(let lineup): LineupView(lineup: lineup)
        case .strip(let items): StripView(items: items)
        case .game(let game): GameCard(game: game)
        case .pinned(let game): PinnedGame(game: game)
        case .progress(let value): ProgressView(value: min(1, max(0, value))).tint(Palette.ac)
        case .divider: Separator()
        }
    }
}

// MARK: testi

struct HeadingView: View {
    @Environment(\.inSheet) private var inSheet
    let heading: HeadingBlock
    var first = false

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                iconText(heading.s, tint: Palette.ac)
                    .font(font).kerning(heading.level < 3 ? -0.4 : -0.2)
                    .foregroundColor(heading.level == 4 ? Palette.mu : Palette.tx)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityLabel(IconText.spoken(heading.s))
                    .accessibilityAddTraits(.isHeader)
                if let detail = heading.detail {
                    iconText(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let trailing = heading.trailing {
                iconText(trailing).font(.jakarta(14, .semibold)).monospacedDigit().foregroundColor(Palette.mu)
            }
            if let pill = heading.pill {
                Pill(text: pill.s, fill: pill.tone == "them" ? Palette.lossFill.opacity(0.16) : Palette.fill,
                     ink: pill.tone == "them" ? Palette.loss : Palette.tx)
            }
            if let action = heading.action { ActionButton(item: action, look: action.look == "link" ? .link : .small) }
        }
        .padding(.horizontal, heading.level == 2 && !inSheet ? 4 : 0)
        .padding(.top, first ? 0 : heading.level < 3 ? 18 : heading.level == 4 ? 4 : 0)
        .id(heading.id ?? "titolo-" + heading.s)
    }

    private var font: Font {
        switch heading.level {
        case 1: return .jakarta(28, .bold, relativeTo: .title)
        case 2: return .jakarta(20, .bold, relativeTo: .title3)
        case 3: return .jakarta(17.5, .bold, relativeTo: .headline)
        default: return .jakarta(14, .semibold, relativeTo: .subheadline)
        }
    }
}

struct TextView: View {
    let text: TextBlock

    var body: some View {
        let size: CGFloat = text.tone == "body" ? 16 : text.tone == nil ? 15 : 14
        let content = text.runs.map { runsText($0, size: size) } ?? iconText(text.s)
        content
            .font(.jakarta(size, text.tone == "loss" ? .semibold : .regular, relativeTo: .subheadline))
            .foregroundColor(text.tone == "loss" ? Palette.loss : text.tone == "body" || text.tone == nil ? Palette.tx : Palette.mu)
            .lineSpacing(2)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityLabel(IconText.spoken(text.s))
    }
}

// MARK: tasti

struct ButtonsView: View {
    @Environment(\.wideSheet) private var wideSheet
    @Environment(\.inSheet) private var inSheet
    @Environment(\.depth) private var depth
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let style: String
    let items: [ActionItem]

    private var indexed: [(offset: Int, element: ActionItem)] { Array(items.enumerated()) }
    private var chosen: Int? { items.firstIndex { $0.on == true } }

    var body: some View {
        switch style {
        case "stack":
            VStack(spacing: 10) {
                ForEach(indexed, id: \.offset) { index, item in
                    if item.toggle == true, index > 0 { Separator() }
                    if item.look == "small" || item.look == "link" { ActionButton(item: item).frame(maxWidth: .infinity) }
                    else { ActionButton(item: item) }
                }
            }
        case "segmented" where items.count <= 4 && !typeSize.isAccessibilitySize, "levels":
            SegmentedBar(items: items)
        case "chips", "segmented":
            FlowLayout { ForEach(indexed, id: \.offset) { ActionButton(item: $0.element, look: .chip) } }
        case "nav":
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) { ForEach(indexed, id: \.offset) { ActionButton(item: $0.element, look: .chip).id($0.offset) } }
                        .padding(.horizontal, 16).padding(.vertical, 2)
                }
                // la scelta accesa resta in vista anche quando è in fondo alla riga
                .onAppear { if let chosen { proxy.scrollTo(chosen, anchor: .center) } }
                .onChange(of: chosen) { now in if let now { withAnimation(reduceMotion ? nil : .easeOut(duration: 0.25)) { proxy.scrollTo(now, anchor: .center) } } }
            }
            .padding(.horizontal, -16)
        case "tools":
            HStack(alignment: .top, spacing: 8) { ForEach(indexed, id: \.offset) { ActionButton(item: $0.element, look: .tool) } }
                .fixedSize(horizontal: false, vertical: true)
        case "row" where items.filter({ $0.glyph != nil }).count >= 3:
            TransportBar(items: items)
        case "row":
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { ForEach(indexed, id: \.offset) { ActionButton(item: $0.element, look: .pill) } }
                VStack(spacing: 8) { ForEach(indexed, id: \.offset) { ActionButton(item: $0.element, look: .pill) } }
            }
        default:
            if items.contains(where: { $0.detail != nil }) {
                EvenGrid(items: items, columns: sizeClass == .regular ? min(4, items.count) : 2) { ChoiceTile(item: $0) }
            } else {
                EvenGrid(items: items, columns: columns, stretchLast: false) { ActionButton(item: $0, look: .tile) }
            }
        }
    }

    /// Nomi corti: tre o quattro per riga; nei fogli due, grandi, perché lì si sceglie in fretta
    /// (tre nei fogli larghi dell'iPad, così anche «Annulla» si vede senza scorrere).
    private var columns: Int {
        let longest = items.map { IconText.spoken($0.label).count }.max() ?? 0
        if items.count == 1 { return 1 }
        if sizeClass == .regular { return min(items.count, longest > 22 ? 2 : longest > 14 ? 3 : 5) }
        if inSheet && depth == 0 { return wideSheet && items.count > 4 && longest <= 18 ? 3 : 2 }
        return longest > 12 ? 2 : items.count >= 6 && longest <= 11 ? 3 : 2
    }
}

/// I comandi della ricostruzione (inizio, indietro, avanti, fine, riproduci) come in un lettore.
private struct TransportBar: View {
    @Environment(\.depth) private var depth
    let items: [ActionItem]

    var body: some View {
        HStack(spacing: 8) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                ItemButton(item: item, dimmed: 0.35) {
                    let play = item.glyph == nil
                    Image(systemName: symbol(item)).font(.system(size: play ? 19 : 16, weight: .semibold))
                        .foregroundColor(play ? .white : Palette.tx)
                        .frame(maxWidth: .infinity, minHeight: 50)
                        .background { if play { Capsule().fill(AccentFill.gradient) } else { Capsule().fill(depth == 0 ? Palette.card : Palette.fill) } }
                        .overlay(Capsule().strokeBorder(Palette.edge, lineWidth: 1))
                }
            }
        }
    }

    /// Un passo alla volta ha il suo segno: il triangolo pieno resta a «Riproduci».
    private func symbol(_ item: ActionItem) -> String {
        switch IconText.split(item.glyph ?? item.label).symbol {
        case "backward.fill"?: return "backward.frame.fill"
        case "play.fill"? where item.glyph != nil: return "forward.frame.fill"
        case let symbol?: return symbol
        case nil: return "play.fill"
        }
    }
}

/// Una scelta con icona, nome e spiegazione («Grass · 7v7 · fino a 15»).
private struct ChoiceTile: View {
    let item: ActionItem

    var body: some View {
        let parts = IconText.split(item.label)
        let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)
        ItemButton(item: item) {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    if let symbol = parts.symbol ?? item.symbol {
                        Image(systemName: symbol).font(.system(size: 17, weight: .semibold)).foregroundColor(item.isOn ? Palette.ac : Palette.mu)
                    }
                    Spacer(minLength: 0)
                    if item.isOn { Image(systemName: "checkmark.circle.fill").font(.system(size: 17)).foregroundColor(Palette.ac) }
                }
                VStack(alignment: .leading, spacing: 1) {
                    Text(parts.text).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx).lineLimit(1).minimumScaleFactor(0.75)
                    if let detail = item.detail {
                        iconText(detail).font(.jakarta(12.5, .medium, relativeTo: .caption)).foregroundColor(item.isOn ? Palette.ac : Palette.mu)
                            .lineLimit(2).minimumScaleFactor(0.8)
                    }
                }
            }
            .padding(13)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .background(item.isOn ? Palette.acFill.opacity(0.14) : Palette.card2, in: shape)
            .overlay(shape.strokeBorder(item.isOn ? Palette.ac : Palette.edge, lineWidth: item.isOn ? 1.5 : 1))
        }
    }
}

/// Gruppi di scelte brevi (ruolo, linea, genere): capsule che si accendono e si spengono.
struct GroupsView: View {
    let groups: [ChoiceGroup]

    var body: some View {
        FlowLayout(spacing: 6) {
            ForEach(Array(groups.enumerated()), id: \.offset) { _, group in
                HStack(spacing: 0) {
                    ForEach(Array(group.items.enumerated()), id: \.offset) { _, item in
                        ItemButton(item: item) {
                            iconText(item.label).font(.jakarta(14, item.isOn ? .bold : .medium)).foregroundColor(item.isOn ? .white : Palette.tx)
                                .padding(.horizontal, 9).frame(minWidth: 36, minHeight: 38)
                                .background { if item.isOn { Capsule().fill(Palette.acFill) } }
                        }
                    }
                }
                .padding(3)
                .background(Palette.fill, in: Capsule())
                .overlay(Capsule().strokeBorder(group.own == true ? Palette.ac : Palette.edge, lineWidth: 1))
            }
        }
    }
}

/// Campi e tasti sulla stessa riga («nome, numero, ＋»).
private struct RowView: View {
    let blocks: [Block]

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
                switch block {
                case .field(let field) where field.kind == "number":
                    AnyField(field: field).frame(width: 72)
                case .buttons(_, let items):
                    ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                        if item.label == "＋" {
                            ItemButton(item: item) {
                                Image(systemName: "plus").font(.system(size: 18, weight: .bold)).foregroundColor(.white)
                                    .frame(width: 54, height: 48).background(AccentFill.gradient, in: Capsule())
                            }
                        } else {
                            ActionButton(item: item, look: .small)
                        }
                    }
                default: BlockView(block: block)
                }
            }
        }
    }
}

// MARK: sezioni che si aprono

private struct SectionView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.depth) private var depth
    let section: SectionBlock

    var body: some View {
        switch section.style {
        case "fold":
            VStack(alignment: .leading, spacing: 12) {
                header(size: 20, padding: 4)
                if section.open { BlocksView(blocks: section.blocks) }
            }
            .padding(.top, 14)
        case "legend":
            VStack(alignment: .leading, spacing: 10) {
                Button { model.tap(section.action) } label: {
                    HStack(spacing: 8) {
                        iconText(section.title, tint: Palette.ac).font(.jakarta(13.5, .semibold, relativeTo: .footnote)).foregroundColor(Palette.tx)
                        Chevron(open: section.open)
                    }
                    .padding(.horizontal, 13).padding(.vertical, 8)
                    .background(Palette.fill, in: Capsule())
                }
                .buttonStyle(PressStyle())
                .modifier(Disclosure(section: section))
                if section.open { BlocksView(blocks: section.blocks) }
            }
        default:
            let nested = section.style == "plain"
            Card(padding: 16) {
                header(size: nested ? 15.5 : 16.5, padding: 0)
                if section.open { BlocksView(blocks: section.blocks) }
            }
            .environment(\.depth, nested ? max(1, depth) : depth)
        }
    }

    private func header(size: CGFloat, padding: CGFloat) -> some View {
        Button { model.tap(section.action) } label: {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    iconText(section.title, tint: Palette.ac).font(.jakarta(size, .bold, relativeTo: .headline)).kerning(-0.3).foregroundColor(Palette.tx)
                    if let detail = section.detail, !detail.isEmpty {
                        iconText(detail).font(.jakarta(13.5, relativeTo: .footnote)).foregroundColor(Palette.mu).multilineTextAlignment(.leading)
                    }
                }
                Spacer(minLength: 8)
                Chevron(open: section.open).frame(width: 30, height: 30).background(Palette.fill, in: Circle())
            }
            .padding(.horizontal, padding)
            .frame(minHeight: 36)
            .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.99))
        .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: section.open)
        .modifier(Disclosure(section: section))
    }

    private struct Disclosure: ViewModifier {
        let section: SectionBlock
        func body(content: Content) -> some View {
            content
                .accessibilityLabel(IconText.spoken(section.title) + (section.detail.map { ", " + IconText.spoken($0) } ?? ""))
                .accessibilityValue(section.open ? "Aperto" : "Chiuso")
        }
    }
}

// MARK: campi

struct AnyField: View {
    let field: FieldBlock
    var body: some View {
        if field.kind == "date" || field.kind == "time" { DateTimeField(field: field) }
        else { FieldView(field: field).id(field.id) }
    }
}

struct FieldView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.fieldHighContrast) private var highContrast
    let field: FieldBlock
    @State private var text = ""
    @State private var committed = ""
    @FocusState private var focused: Bool

    var body: some View {
        Group {
            switch field.kind {
            case "password":
                SecureField(text: $text, prompt: prompt) { Text(field.label) }.textContentType(.password)
            case "multiline":
                TextField(text: $text, prompt: prompt, axis: .vertical) { Text(field.label) }.lineLimit(3...10)
            default:
                TextField(text: $text, prompt: prompt) { Text(field.label) }
                    .keyboardType(field.kind == "number" ? .numbersAndPunctuation : field.kind == "email" ? .emailAddress : .default)
                    .textInputAutocapitalization(field.kind == "email" ? .never : .sentences)
                    .autocorrectionDisabled()
                    .multilineTextAlignment(field.kind == "number" ? .center : .leading)
            }
        }
        .font(.jakarta(16.5, field.kind == "number" ? .semibold : .medium))
        .foregroundColor(Palette.tx)
        .tint(Palette.ac)
        .padding(.horizontal, field.kind == "number" ? 6 : 14).padding(.vertical, 12)
        .frame(minHeight: 48)
        .background(Palette.fill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
            .strokeBorder(field.bad == true ? Palette.lossFill : focused ? Palette.ac : highContrast ? Palette.sep : .clear, lineWidth: 1.5))
        .animation(.easeOut(duration: 0.15), value: focused)
        .focused($focused)
        .accessibilityLabel(field.label)
        .onAppear { reset() }
        // il valore nuovo si legge dal parametro: su iOS 16 la chiusura vede ancora le proprietà di prima
        .onChange(of: Echo(revision: model.revision, value: field.value)) { echo in
            text = echo.value
            committed = echo.value
        }
        .onChange(of: text) { value in
            if focused { model.input(field.id, value, secure: field.kind == "password") }
        }
        .onChange(of: focused) { isFocused in if !isFocused { commit() } }
        .onSubmit { commit() }
        .onDisappear { commit() }
    }

    private var prompt: Text {
        Text(field.placeholder.isEmpty ? field.label : field.placeholder).foregroundColor(Palette.mu.opacity(0.85))
    }

    private func reset() {
        text = field.value
        committed = field.value
    }

    private func commit() {
        guard field.kind != "password", text != committed else { return }
        committed = text
        model.commit(field.id, text)
    }
}

private struct Echo: Equatable {
    let revision: Int
    let value: String
}

/// Data e ora con i selettori di iOS, nel formato che il motore si aspetta (come i campi del browser).
private struct DateTimeField: View {
    @EnvironmentObject private var model: AppModel
    let field: FieldBlock

    var body: some View {
        Group {
            if let date = formatter.date(from: field.value) {
                DatePicker(selection: Binding(get: { date }, set: { model.commit(field.id, formatter.string(from: $0)) }),
                           displayedComponents: field.kind == "date" ? .date : .hourAndMinute) { label }
                    .tint(Palette.acFill)
            } else {
                HStack {
                    label
                    Spacer()
                    Button("Imposta") { model.commit(field.id, formatter.string(from: Date())) }
                        .font(.jakarta(15, .semibold)).foregroundColor(Palette.ac).buttonStyle(PressStyle())
                }
            }
        }
        .frame(minHeight: 44)
    }

    private var label: some View { Text(field.label).font(.jakarta(16, .medium)).foregroundColor(Palette.tx) }

    private var formatter: DateFormatter {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = field.kind == "date" ? "yyyy-MM-dd" : "HH:mm"
        return formatter
    }
}

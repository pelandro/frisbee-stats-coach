import SwiftUI
import UIKit
import UltimateCore

// MARK: testo con icone

/// La durata di una partita aperta scorre da sola, senza ridisegnare la schermata. Dopo mezza giornata (partita dimenticata aperta) resta il testo del motore.
func elapsedText(since start: Double?, fallback: String?) -> Text {
    guard let start else { return Text(verbatim: fallback ?? "") }
    let date = Date(timeIntervalSince1970: start / 1000)
    return abs(date.timeIntervalSinceNow) < 12 * 3600 ? Text(date, style: .timer) : Text(verbatim: fallback ?? "")
}

/// «1 meta», «8 mete».
func metas(_ count: Int) -> String { count == 1 ? "1 meta" : "\(count) mete" }

/// Le emoji-icona della PWA diventano simboli di iOS dentro il testo, con la stessa grandezza delle lettere.
func iconText(_ string: String, tint: Color? = nil) -> Text {
    var out = Text(verbatim: "")
    let pieces = IconText.pieces(string)
    for (index, piece) in pieces.enumerated() {
        switch piece {
        // il punto che separa resta a fine riga: la riga dopo comincia con la voce
        case .text(let text): out = out + Text(verbatim: text.replacingOccurrences(of: " · ", with: "\u{00A0}· "))
        case .symbol(let name):
            var symbol = Text(Image(systemName: name))
            if let tint { symbol = symbol.foregroundColor(meaning(of: name) ?? tint) }
            out = out + symbol
            if index < pieces.count - 1 { out = out + Text(verbatim: "\u{00A0}\u{202F}") }
        }
    }
    return out
}

/// I simboli con un significato hanno sempre il loro colore: turnover arancio, difesa blu, meta subita rosso.
private func meaning(of symbol: String) -> Color? {
    switch symbol {
    case "arrow.clockwise": return Palette.to
    case "shield.fill": return Palette.df
    case "xmark.circle.fill": return Palette.loss
    default: return nil
    }
}

/// Testo con pezzi in grassetto o colorati.
func runsText(_ runs: [TextRun], size: CGFloat) -> Text {
    runs.reduce(Text(verbatim: "")) { out, run in
        var piece = iconText(run.s)
        if run.b == true { piece = piece.font(.jakarta(size, .bold)) }
        // un colore solo per pezzo: in un Text vince il primo che si applica, quindi quello del grassetto coprirebbe quello con un significato
        if let color = Tone.color(run.c) ?? (run.b == true ? Palette.tx : nil) { piece = piece.foregroundColor(color) }
        return out + piece
    }
}

enum Tone {
    static func color(_ name: String?) -> Color? {
        switch name {
        case "win": return Palette.win
        case "loss": return Palette.loss
        case "ok": return Palette.ac
        case "to": return Palette.to
        case "df": return Palette.df
        case "live": return Palette.live
        case "mu": return Palette.mu
        case let series? where series.hasPrefix("dv-") || series.hasPrefix("ch-"): return Color.drawing(series)
        default: return nil
        }
    }
}

extension ActionItem {
    /// Ciò che VoiceOver legge: la descrizione della PWA, se c'è, altrimenti l'etichetta senza icone.
    var spoken: String {
        if let hint { return hint }
        let text = IconText.spoken(label)
        let name = text.isEmpty ? (label == "＋" ? "Aggiungi" : label) : text
        return detail.map { name + ", " + IconText.spoken($0) } ?? name
    }
    var symbol: String? { icon.flatMap { IconText.symbols[$0] } }
}

// MARK: tasti

struct PressStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var scale: CGFloat = 0.97

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? scale : 1)
            .opacity(configuration.isPressed ? 0.8 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

extension View {
    /// I tasti rotondi e le capsule sono alti 38 punti: l'area che risponde al tocco arriva ai 44 consigliati da Apple.
    func touchArea() -> some View { contentShape(Rectangle().inset(by: -3)) }
}

/// Un'azione del motore come tasto, con l'aspetto che si vuole. Un tasto «spento» resta toccabile: spiega perché, come nella PWA.
struct ItemButton<Label: View>: View {
    @EnvironmentObject private var model: AppModel
    let item: ActionItem
    var dimmed = 0.42
    @ViewBuilder let label: Label

    var body: some View {
        Button(role: item.destructive == true ? .destructive : nil) {
            model.tap(item)
        } label: {
            label.touchArea()
        }
        .buttonStyle(PressStyle())
        .opacity(item.isOff && !item.isOn ? dimmed : 1)   // spento ma scelto (per esempio chi ha il disco): è un'informazione e si deve leggere
        .accessibilityLabel(item.spoken)
        .accessibilityAddTraits(item.isOn ? .isSelected : [])
        .accessibilityHint(item.isOff ? (item.why ?? "Non disponibile") : "")
    }
}

/// Il verde dei tasti principali: pieno, con un velo di luce in alto.
enum AccentFill {
    static let gradient = LinearGradient(colors: [Color(uiColor: UIColor(hex: "#2aa574")), Palette.acFill], startPoint: .top, endPoint: .bottom)
}

struct ActionButton: View {
    enum Look { case automatic, big, pill, chip, small, tile, tool, link }

    @EnvironmentObject private var model: AppModel
    @Environment(\.fieldHighContrast) private var highContrast
    @Environment(\.depth) private var depth
    @Environment(\.inSheet) private var inSheet
    @ScaledMetric(relativeTo: .body) private var unit: CGFloat = 1
    let item: ActionItem
    var look: Look = .automatic
    /// Accanto a un altro tasto: prende tutta l'altezza della riga, così i due restano alti uguali anche se una scritta va a capo.
    var fillsRow = false

    var body: some View {
        if item.toggle == true {
            Toggle(isOn: Binding(get: { item.isOn }, set: { _ in model.tap(item) })) {
                VStack(alignment: .leading, spacing: 3) {
                    iconText(item.label).font(.jakarta(16, .medium)).foregroundColor(Palette.tx)
                    if let detail = item.detail { iconText(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            .tint(Palette.acFill)
            .padding(.vertical, 4)
        } else {
            ItemButton(item: item) { face }
        }
    }

    private var resolved: Look {
        guard look == .automatic else { return look }
        switch item.look {
        case "big", "stick": return .big
        case "small": return .small
        case "link": return .link
        case "tool": return .tool
        default: return .pill
        }
    }
    private var extra: CGFloat { highContrast ? 6 : 0 }

    @ViewBuilder private var face: some View {
        switch resolved {
        case .automatic, .big:
            HStack(spacing: 10) {
                photo
                title(17, .semibold, tint: strong ? nil : item.destructive == true ? nil : Palette.ac)
            }
            .padding(.horizontal, 18).padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: Metric.main * min(unit, 1.3) + extra)
            .modifier(Paint(item: item, shape: Capsule(), depth: depth))
        case .pill:
            title(15.5, .semibold, tint: strong || item.destructive == true ? nil : Palette.ac)
                .padding(.horizontal, 14).padding(.vertical, 8)
                .frame(maxWidth: .infinity, minHeight: Metric.regular * min(unit, 1.3) + extra, maxHeight: fillsRow ? .infinity : nil)
                .modifier(Paint(item: item, shape: Capsule(), depth: depth))
        case .chip:
            HStack(spacing: 7) {
                if let dot = item.dot { Circle().fill(Palette.heat(dot)).frame(width: 9, height: 9) }
                title(15, item.isOn ? .semibold : .medium)
            }
            .padding(.horizontal, 15).padding(.vertical, 8)
            .frame(minHeight: Metric.small * min(unit, 1.3) + extra)
            .modifier(Paint(item: item, shape: Capsule(), depth: depth))
        case .small:
            title(14.5, .semibold, tint: strong ? nil : Palette.ac)
                .padding(.horizontal, 16).padding(.vertical, 8)
                .frame(minHeight: Metric.small * min(unit, 1.3) + extra)
                .modifier(Paint(item: item, shape: Capsule(), depth: depth))
        case .tile:
            HStack(spacing: 8) {
                photo
                title(15.5, .semibold)
            }
            .padding(.horizontal, 8).padding(.vertical, 8)
            .frame(maxWidth: .infinity, minHeight: (inSheet ? Metric.main : Metric.regular) * min(unit, 1.3) + extra, maxHeight: fillsRow ? .infinity : nil)   // nei fogli si sceglie in fretta: più alti
            .modifier(Paint(item: item, shape: Capsule(), depth: depth))
        case .tool:
            VStack(spacing: 6) {
                let parts = IconText.split(item.label)
                if let symbol = item.symbol ?? parts.symbol { Image(systemName: symbol).font(.system(size: 18, weight: .semibold)).foregroundColor(Palette.ac) }
                Text(parts.text).font(.jakarta(12.5, .semibold, relativeTo: .caption)).foregroundColor(Palette.tx)
                    .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
            }
            .padding(.horizontal, 4).padding(.vertical, 9)
            .frame(maxWidth: .infinity, minHeight: 66, maxHeight: .infinity)
            .modifier(Paint(item: item, shape: RoundedRectangle(cornerRadius: Metric.tile, style: .continuous), depth: depth))
        case .link:
            title(15.5, .semibold, tint: item.destructive == true ? nil : Palette.ac)
                .foregroundColor(item.destructive == true ? Palette.loss : Palette.ac)
                .padding(.vertical, 8).padding(.horizontal, 4)
                .frame(minHeight: Metric.small)
        }
    }

    private var strong: Bool { item.primary == true || item.isOn }

    @ViewBuilder private var photo: some View {
        if let image = playerImage(item.image) {
            Image(uiImage: image).resizable().scaledToFill().frame(width: 30, height: 30).clipShape(Circle())
        }
    }

    private func title(_ size: CGFloat, _ weight: Font.JakartaWeight, tint: Color? = nil) -> some View {
        VStack(spacing: 2) {
            iconText(item.label, tint: tint).font(.jakarta(size, weight))
                .multilineTextAlignment(.center)
                // una parola sola non si spezza a metà: semmai si rimpicciolisce un poco
                .lineLimit(item.label.contains(" ") ? 3 : 1)
                .minimumScaleFactor(0.75)
            if let detail = item.detail {
                iconText(detail).font(.jakarta(12.5, .medium, relativeTo: .caption)).opacity(0.72).multilineTextAlignment(.center)
            }
        }
    }
}

/// Colori di un tasto secondo ciò che è: principale, acceso, distruttivo, secondario.
struct Paint<S: InsettableShape>: ViewModifier {
    @Environment(\.fieldHighContrast) private var highContrast
    @Environment(\.fieldReducedEffects) private var reducedEffects
    let item: ActionItem
    let shape: S
    var depth = 0

    func body(content: Content) -> some View {
        let strong = item.primary == true || item.isOn
        let danger = item.destructive == true
        // in fondo a una pagina «Termina partita» è rosso anche se per la PWA non cancella nulla
        content
            .foregroundColor(strong ? .white : danger ? Palette.loss : Palette.tx)
            .background {
                if strong && !danger { shape.fill(AccentFill.gradient) }
                else if danger { shape.fill(Palette.lossFill.opacity(0.13)) }
                else if item.look == "alt" { shape.fill(Color.clear) }
                else { shape.fill(depth == 0 ? Palette.card : Palette.fill) }
            }
            .overlay(shape.strokeBorder(border(strong: strong, danger: danger), lineWidth: highContrast ? 1.5 : 1))
            .shadow(color: item.primary == true && !item.isOff && !reducedEffects ? Palette.acFill.opacity(0.32) : .clear, radius: 10, y: 5)
            .animation(.easeOut(duration: 0.18), value: item.isOn)
    }

    private func border(strong: Bool, danger: Bool) -> Color {
        if highContrast { return strong ? .clear : Palette.sep }
        if strong { return Color.white.opacity(0.16) }
        if danger { return Palette.loss.opacity(0.22) }
        return item.look == "alt" ? Palette.sep : Palette.edge
    }
}

// MARK: selettore a segmenti

/// Il selettore della PWA: una capsula che scivola sotto la scelta attiva.
struct SegmentedBar: View {
    @Namespace private var space
    @Environment(\.fieldHighContrast) private var highContrast
    @Environment(\.fieldReducedEffects) private var reducedEffects
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.depth) private var depth
    let items: [ActionItem]
    var floating = false
    var height = Metric.regular
    var fits = false

    var body: some View {
        SegmentsLayout(stretch: !fits) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                ItemButton(item: item) {
                    VStack(spacing: 1) {
                        iconText(item.label, tint: item.isOn ? nil : Palette.ac)
                            .font(.jakarta(15, item.isOn ? .semibold : .medium)).lineLimit(1).minimumScaleFactor(0.68)
                        if let detail = item.detail {
                            Text(detail).font(.jakarta(11.5, .medium, relativeTo: .caption2)).opacity(0.75).lineLimit(1).minimumScaleFactor(0.7)
                        }
                    }
                    .foregroundColor(item.isOn ? Palette.selInk : Palette.tx)
                    .padding(.horizontal, fits ? 14 : items.count > 3 ? 4 : 8)   // con quattro voci lo spazio serve alle parole
                    .frame(maxWidth: fits ? nil : .infinity, minHeight: (item.detail == nil ? height : height + 10) - 6)
                    .background {
                        if item.isOn {
                            Capsule().fill(Palette.sel).matchedGeometryEffect(id: "scelta", in: space)
                                .shadow(color: .black.opacity(0.16), radius: 5, y: 2)
                        }
                    }
                }
            }
        }
        .padding(3)
        .modifier(Track(floating: floating, depth: depth))
        .animation(reduceMotion || reducedEffects ? nil : .spring(response: 0.32, dampingFraction: 0.82), value: items.firstIndex { $0.isOn })
    }

    private struct Track: ViewModifier {
        @Environment(\.fieldHighContrast) private var highContrast
        let floating: Bool
        let depth: Int
        func body(content: Content) -> some View {
            if floating {
                content.floatingGlass(Capsule())
            } else {
                content.background(depth == 0 ? Palette.card : Palette.fill, in: Capsule())
                    .overlay(Capsule().strokeBorder(highContrast ? Palette.sep : Palette.edge, lineWidth: 1))
            }
        }
    }
}

/// Segmenti larghi uguali finché ogni parola ci sta; altrimenti ognuno quanto gli serve. Così le scritte restano tutte della stessa grandezza
/// (con le caselle tutte uguali si rimpiccioliva solo la voce più lunga).
private struct SegmentsLayout: Layout {
    var spacing: CGFloat = 2
    var stretch = true

    private func widths(_ subviews: Subviews, in total: CGFloat?) -> [CGFloat] {
        let natural = subviews.map { $0.sizeThatFits(.unspecified).width }
        let sum = natural.reduce(0, +)
        guard let total, total.isFinite, !natural.isEmpty else { return natural }
        let room = max(0, total - spacing * CGFloat(natural.count - 1))
        if sum > room { return natural.map { $0 * room / max(sum, 1) } }
        guard stretch else { return natural }
        let even = room / CGFloat(natural.count)
        if (natural.max() ?? 0) <= even { return natural.map { _ in even } }
        return natural.map { $0 + (room - sum) / CGFloat(natural.count) }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let widths = widths(subviews, in: proposal.width)
        let height = zip(subviews, widths).map { $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)).height }.max() ?? 0
        return CGSize(width: widths.reduce(0, +) + spacing * CGFloat(max(0, widths.count - 1)), height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX
        for (view, width) in zip(subviews, widths(subviews, in: bounds.width)) {
            view.place(at: CGPoint(x: x, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: width, height: bounds.height))
            x += width + spacing
        }
    }
}

/// L'icona di una riga (elenchi, aiuto, impostazioni del dispositivo): sempre lo stesso quadretto.
struct IconBadge: View {
    let symbol: String
    var ink = Palette.ac
    var fill = Palette.acFill.opacity(0.15)

    var body: some View {
        Image(systemName: symbol).font(.system(size: 16, weight: .semibold)).foregroundColor(ink)
            .frame(width: 36, height: 36)
            .background(fill, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .accessibilityHidden(true)
    }
}

/// Meno / valore / più, in una capsula sola.
struct StepperRow: View {
    @EnvironmentObject private var model: AppModel
    let block: StepperBlock

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                iconText(block.label).font(.jakarta(16, .medium)).foregroundColor(Palette.tx)
                if let detail = block.detail { iconText(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            HStack(spacing: 0) {
                key(block.minus, "minus")
                Text(block.value).font(.jakarta(16, .bold)).monospacedDigit().foregroundColor(Palette.tx)
                    .contentTransition(.numericText())
                    .animation(.easeOut(duration: 0.18), value: block.value)
                    .lineLimit(1).fixedSize()
                    .frame(minWidth: 54)
                key(block.plus, "plus")
            }
            .background(Palette.fill, in: Capsule())
            .overlay(Capsule().strokeBorder(Palette.edge, lineWidth: 1))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(IconText.spoken(block.label))
        .accessibilityValue(block.value)
        .accessibilityAdjustableAction { direction in
            if direction == .increment { model.tap(block.plus) } else if direction == .decrement { model.tap(block.minus) }
        }
    }

    private func key(_ item: ActionItem, _ symbol: String) -> some View {
        ItemButton(item: item) {
            Image(systemName: symbol).font(.system(size: 15, weight: .bold)).foregroundColor(Palette.ac).frame(width: 48, height: Metric.regular)
        }
    }
}

// MARK: scorrere di lato

/// Una riga che scorre di lato e lo fa vedere: finché a destra c'è altro, il bordo sfuma e compare una freccia.
struct SideScroll<Content: View>: View {
    /// in una tabella la freccia coprirebbe un numero: lì basta la sfumatura
    var arrow = true
    @State private var content: CGRect = .zero
    @State private var width: CGFloat = 0
    @ViewBuilder let row: () -> Content

    private var more: Bool { width > 0 && content.width > 0 && content.maxX > width + 12 }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            row().background(GeometryReader { Color.clear.preference(key: SpanKey.self, value: $0.frame(in: .named("lato"))) })
        }
        .coordinateSpace(name: "lato")
        .onPreferenceChange(SpanKey.self) { content = $0 }
        .background(GeometryReader { space in
            Color.clear.onAppear { width = space.size.width }.onChange(of: space.size.width) { width = $0 }
        })
        .mask {
            HStack(spacing: 0) {
                Color.black
                LinearGradient(colors: [.black, .black.opacity(more ? 0.05 : 1)], startPoint: .leading, endPoint: .trailing).frame(width: 40)
            }
        }
        .overlay(alignment: .trailing) {
            if more && arrow {
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .heavy)).foregroundColor(Palette.ac)
                    .frame(width: 24, height: 24).background(Palette.fill, in: Circle())
                    .padding(.trailing, 2)
                    .allowsHitTesting(false).accessibilityHidden(true)
            }
        }
    }

    private struct SpanKey: PreferenceKey {
        static var defaultValue: CGRect { .zero }
        static func reduce(value: inout CGRect, nextValue: () -> CGRect) { let next = nextValue(); if next != .zero { value = next } }
    }
}

// MARK: disposizioni

/// Le pillole vanno a capo come parole.
struct FlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = arrange(subviews, width: proposal.width ?? .infinity)
        return CGSize(width: proposal.width ?? rows.map(\.width).max() ?? 0,
                      height: rows.map(\.height).reduce(0, +) + spacing * CGFloat(max(0, rows.count - 1)))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(subviews, width: bounds.width) {
            var x = bounds.minX
            for (index, size) in row.items {
                subviews[index].place(at: CGPoint(x: x, y: y + (row.height - size.height) / 2), proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += row.height + spacing
        }
    }

    private struct Row { var items: [(Int, CGSize)] = []; var width: CGFloat = 0; var height: CGFloat = 0 }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> [Row] {
        var rows: [Row] = [], row = Row()
        for index in subviews.indices {
            var size = subviews[index].sizeThatFits(.unspecified)
            if size.width > width { size = subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil)) }
            let needed = row.items.isEmpty ? size.width : row.width + spacing + size.width
            if needed > width, !row.items.isEmpty {
                rows.append(row)
                row = Row()
            }
            row.width = row.items.isEmpty ? size.width : row.width + spacing + size.width
            row.height = max(row.height, size.height)
            row.items.append((index, size))
        }
        if !row.items.isEmpty { rows.append(row) }
        return rows
    }
}

/// Griglia a colonne uguali; l'ultima casella sola occupa tutta la riga.
struct EvenGrid<Item, Cell: View>: View {
    @Environment(\.dynamicTypeSize) private var typeSize
    let items: [Item]
    var columns = 2
    var spacing: CGFloat = 8
    var stretchLast = true
    @ViewBuilder let cell: (Item) -> Cell

    var body: some View {
        let count = typeSize.isAccessibilitySize ? 1 : max(1, columns)
        VStack(spacing: spacing) {
            ForEach(Array(stride(from: 0, to: items.count, by: count)), id: \.self) { start in
                HStack(alignment: .top, spacing: spacing) {
                    let row = Array(items[start..<min(start + count, items.count)])
                    ForEach(Array(row.enumerated()), id: \.offset) { cell($0.element).frame(maxWidth: .infinity) }
                    if row.count < count, !(stretchLast && row.count == 1 && count == 2) {
                        ForEach(row.count..<count, id: \.self) { _ in Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

// MARK: piccoli pezzi

struct Pill: View {
    let text: String
    var fill: Color
    var ink: Color
    var dot = false

    var body: some View {
        HStack(spacing: 5) {
            if dot { Circle().fill(ink).frame(width: 6, height: 6) }
            iconText(text).font(.jakarta(12, .bold, relativeTo: .caption)).kerning(0.2)
        }
        .lineLimit(1)
        .padding(.horizontal, 10).padding(.vertical, 5)
        .foregroundColor(ink)
        .background(fill, in: Capsule())
        .fixedSize()
        .accessibilityLabel(IconText.spoken(text))
    }
}

struct Avatar: View {
    let image: String?
    let text: String
    var size: CGFloat = 40

    var body: some View {
        Group {
            if let photo = playerImage(image) {
                Image(uiImage: photo).resizable().scaledToFill()
            } else {
                Text(text).font(.jakarta(size * 0.38, .bold)).foregroundColor(Palette.mu)
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Palette.fill)
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }
}

struct Chevron: View {
    var open: Bool? = nil
    var body: some View {
        Image(systemName: open == nil ? "chevron.right" : "chevron.down")
            .font(.system(size: 13, weight: .semibold)).foregroundColor(Palette.mu)
            .rotationEffect(.degrees(open == true ? 180 : 0))
            .accessibilityHidden(true)
    }
}

struct Separator: View {
    var inset: CGFloat = 0
    var body: some View { Rectangle().fill(Palette.sep).frame(height: 0.75).padding(.leading, inset).accessibilityHidden(true) }
}

/// Avvisi in alto, con un tasto («Annulla», «Ripristina», «Correggi») quando il motore lo offre.
struct ToastView: View {
    @EnvironmentObject private var model: AppModel
    let toast: AppModel.Toast

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: toast.isError ? "exclamationmark.triangle.fill" : "info.circle.fill")
                .foregroundColor(toast.isError ? Palette.loss : Palette.ac)
                .accessibilityHidden(true)
            iconText(toast.message).font(.jakarta(15, .medium)).foregroundColor(Palette.tx).fixedSize(horizontal: false, vertical: true)
            if let button = toast.button {
                Button(button) { model.act("tundo") }.font(.jakarta(15, .bold)).foregroundColor(Palette.ac).buttonStyle(PressStyle())
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 13)
        .floatingGlass(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .onTapGesture { model.hideToast() }   // un tocco lo chiude: ciò che copre torna subito raggiungibile
        .padding(.horizontal, 16)
        .transition(.move(edge: .top).combined(with: .opacity))
    }
}

import SwiftUI
import UIKit
import UltimateCore

// MARK: numeri

/// Piastrelle dei numeri: «big» il valore domina, «mini» più fitte; il filo a sinistra dice di che si parla
/// (verde riuscito, arancio turnover, blu difese, grigio il resto).
struct TilesView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    let tiles: TilesBlock

    var body: some View {
        EvenGrid(items: tiles.items, columns: tiles.columns ?? (sizeClass == .regular ? wide : 2)) { TileView(tile: $0, mini: tiles.style == "mini") }
    }

    /// Su iPad tre o quattro per riga: il numero che lascia meno caselle vuote.
    private var wide: Int {
        let count = tiles.items.count
        if count <= 4 { return max(2, count) }
        return (3 - count % 3) % 3 < (4 - count % 4) % 4 ? 3 : 4
    }
}

private struct TileView: View {
    @Environment(\.fieldHighContrast) private var highContrast
    let tile: TileItem
    let mini: Bool

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Metric.tile, style: .continuous)
        VStack(alignment: .leading, spacing: mini ? 2 : 4) {
            iconText(tile.label, tint: Palette.ac).font(.jakarta(13, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                .fixedSize(horizontal: false, vertical: true)
            Text(tile.value).font(.jakarta(mini ? 21 : 31, .bold, relativeTo: .title)).kerning(mini ? -0.3 : -0.9).monospacedDigit()
                .foregroundColor(Palette.tx).lineLimit(1).minimumScaleFactor(0.6)
            if let sub = tile.sub {
                iconText(sub).font(.jakarta(12.5, relativeTo: .caption)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, 14).padding(.vertical, mini ? 11 : 14)
        .padding(.leading, mini ? 3 : 0)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(ground, in: shape)
        .overlay(alignment: .leading) { if mini { Rectangle().fill(Tone.color(tile.kind) ?? Palette.sep).frame(width: 3) } }
        .clipShape(shape)
        .overlay(shape.strokeBorder(border, lineWidth: 1))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(IconText.spoken(tile.label))
        .accessibilityValue([tile.value, tile.sub.map(IconText.spoken) ?? ""].filter { !$0.isEmpty }.joined(separator: ", "))
    }

    private var ground: Color {
        tile.on == true ? Palette.acFill.opacity(0.14) : Palette.card2
    }
    private var border: Color {
        if highContrast { return Palette.sep }
        return tile.on == true ? Palette.ac.opacity(0.6) : Palette.edge
    }
}

/// Un totale nelle sue parti: la percentuale in grande, una barra divisa e una riga per parte, con lo stesso colore e il suo numero.
/// La tacca è il valore di riferimento (le altre partite della squadra).
struct SplitView: View {
    let split: SplitBlock

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(split.title).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx)
                Spacer(minLength: 4)
                Text(split.value).font(.jakarta(27, .bold, relativeTo: .title2)).kerning(-0.7).monospacedDigit().foregroundColor(Palette.tx)
                Text(split.sub).font(.jakarta(13, relativeTo: .footnote)).monospacedDigit().foregroundColor(Palette.mu)
            }
            .accessibilityElement(children: .combine)
            bar
            VStack(spacing: 6) { ForEach(Array(split.parts.enumerated()), id: \.offset) { _, part in row(part) } }
            if let note = split.note {
                HStack(spacing: 8) {
                    Capsule().fill(Palette.tx).frame(width: 3, height: 13).frame(width: 11)
                    Text(note).font(.jakarta(12.5, relativeTo: .caption)).foregroundColor(Palette.mu).fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.vertical, 2)
    }

    private var bar: some View {
        let shown = split.parts.filter { $0.value > 0 }
        return GeometryReader { space in
            let free = max(0, space.size.width - 2 * CGFloat(max(0, shown.count - 1)))
            HStack(spacing: 2) {
                ForEach(Array(shown.enumerated()), id: \.offset) { _, part in
                    RoundedRectangle(cornerRadius: 3, style: .continuous).fill(Palette.bar(part.kind))
                        .frame(width: free * CGFloat(part.value) / CGFloat(max(1, split.total)))
                }
            }
            .overlay(alignment: .leading) { if let mark = split.mark { Mark(height: 20).offset(x: space.size.width * mark - 2.5, y: 0) } }
        }
        .frame(height: 12)
        .padding(.vertical, 4)
        .accessibilityHidden(true)   // ogni parte ha già la sua riga, con il numero
    }

    private func row(_ part: SplitBlock.Part) -> some View {
        HStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 3, style: .continuous).fill(Palette.bar(part.kind)).frame(width: 11, height: 11).accessibilityHidden(true)
            Text(part.label).font(.jakarta(14.5, relativeTo: .subheadline)).foregroundColor(Palette.tx).fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 8)
            Text(String(part.value)).font(.jakarta(15, .bold, relativeTo: .subheadline)).monospacedDigit().foregroundColor(Palette.tx)
        }
        .accessibilityElement(children: .combine)
    }
}

/// La tacca di riferimento: scura, con un bordo del colore del riquadro, così si vede su ogni barra.
private struct Mark: View {
    var height: CGFloat
    var body: some View {
        Capsule().fill(Palette.tx).frame(width: 3, height: height).padding(1).background(Palette.card, in: Capsule())
    }
}

/// Voci a confronto: nome e numero sopra, barra sotto; tutte partono dallo stesso punto, quindi si leggono a occhio.
struct BarsView: View {
    @Environment(\.dynamicTypeSize) private var typeSize
    let items: [BarItem]

    var body: some View {
        VStack(spacing: 13) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                VStack(alignment: .leading, spacing: 5) {
                    title(item)
                    track(item).accessibilityHidden(true)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(.vertical, 2)
    }

    @ViewBuilder private func title(_ item: BarItem) -> some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 1) { name(item); numbers(item) }
        } else {
            HStack(alignment: .firstTextBaseline, spacing: 10) { name(item).frame(maxWidth: .infinity, alignment: .leading); numbers(item).layoutPriority(1) }
        }
    }

    private func name(_ item: BarItem) -> some View {
        iconText(item.label).font(.jakarta(15, .medium, relativeTo: .subheadline)).foregroundColor(Palette.tx).fixedSize(horizontal: false, vertical: true)
    }

    private func numbers(_ item: BarItem) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(item.value).font(.jakarta(15.5, .bold, relativeTo: .subheadline)).foregroundColor(Palette.tx)
            if let sub = item.sub { iconText(sub).font(.jakarta(12.5, relativeTo: .caption)).foregroundColor(Palette.mu) }
        }
        .monospacedDigit()
    }

    private func track(_ item: BarItem) -> some View {
        GeometryReader { space in
            Capsule().fill(Palette.fill)
                .overlay(alignment: .leading) {
                    if item.frac > 0 { Capsule().fill(Palette.bar(item.kind)).frame(width: max(6, space.size.width * min(1, item.frac))) }
                }
                .overlay(alignment: .leading) { if let mark = item.mark { Mark(height: 14).offset(x: min(space.size.width - 5, max(0, space.size.width * mark - 2.5))) } }
        }
        .frame(height: 7)
        .padding(.vertical, 3)
    }
}

/// Goal + Assist + Difese − Turnover = +/−: il conto intero, in una riga.
struct EquationView: View {
    let items: [EquationItem]

    var body: some View {
        HStack(alignment: .top, spacing: 2) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                if let sign = item.sign {
                    Text(sign).font(.jakarta(18, relativeTo: .title3)).foregroundColor(Palette.mu).padding(.top, 5)
                }
                VStack(spacing: 1) {
                    Text(item.value).font(.jakarta(26, item.total == true ? .heavy : .semibold, relativeTo: .title2)).kerning(-0.6).monospacedDigit().foregroundColor(Palette.tx)
                    Text(item.label).font(.jakarta(12, .medium, relativeTo: .caption)).foregroundColor(Palette.mu)
                }
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity)
            }
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(items.map { $0.label + " " + $0.value }.joined(separator: ", "))
    }
}

/// Voci e valori, uno per riga.
struct PairsView: View {
    let items: [PairItem]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                if index > 0 { Separator() }
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        iconText(item.label).font(.jakarta(15.5, .medium)).foregroundColor(Palette.tx)
                        if let detail = item.detail { iconText(detail).font(.jakarta(12.5, relativeTo: .caption)).foregroundColor(Palette.mu) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Text(item.text).font(.jakarta(15.5, .bold)).monospacedDigit().foregroundColor(Palette.tx).multilineTextAlignment(.trailing)
                }
                .padding(.vertical, 11)
                .accessibilityElement(children: .combine)
            }
        }
    }
}

/// Voci di menu: icona, nome, spiegazione.
struct ListView: View {
    let items: [ListItem]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                if index > 0 { Separator(inset: item.icon == nil ? 0 : 50) }
                ItemButton(item: item.action) {
                    HStack(spacing: 14) {
                        if let symbol = item.icon.flatMap({ IconText.symbols[$0] }) {
                            Image(systemName: symbol).font(.system(size: 16, weight: .semibold)).foregroundColor(item.color == nil ? Palette.ac : .white)
                                .frame(width: 36, height: 36)
                                .background(Palette.hex(item.color) ?? Palette.acFill.opacity(0.15), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            iconText(item.title).font(.jakarta(16, .semibold)).foregroundColor(item.action.destructive == true ? Palette.loss : Palette.tx)
                            if let detail = item.detail { iconText(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
                        }
                        .multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if let trailing = item.trailing { Text(trailing).font(.jakarta(14, .medium)).foregroundColor(Palette.mu) }
                        Chevron()
                    }
                    .padding(.vertical, 11)
                }
            }
        }
    }
}

// MARK: tabelle

/// Tabelle con la prima colonna ferma: le altre scorrono di lato.
struct TableView: View {
    @EnvironmentObject private var model: AppModel
    @ScaledMetric(relativeTo: .subheadline) private var rowHeight: CGFloat = 46
    @ScaledMetric(relativeTo: .subheadline) private var headHeight: CGFloat = 38
    @ScaledMetric(relativeTo: .subheadline) private var unit: CGFloat = 1
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var verticalSize
    /// la tabella non ci sta tutta e scorre di lato
    @State private var cut = false
    let table: TableBlock

    var body: some View {
        if table.style == "compare", (table.rows.first?.cells.count ?? 0) <= 4 { compact } else { scrolling }
    }

    /// Quanto serve a una colonna di valori: la parola più lunga del titolo, il valore intero, con un limite.
    private func width(of column: Int) -> CGFloat {
        func measure(_ text: String, _ size: CGFloat, _ name: String) -> CGFloat {
            (text as NSString).size(withAttributes: [.font: UIFont(name: name, size: size) ?? .systemFont(ofSize: size, weight: .bold)]).width
        }
        var width: CGFloat = 40
        for row in table.rows where column < row.cells.count {
            let cell = row.cells[column]
            if row.head {
                let title = IconText.spoken(cell.s)
                for word in title.split(separator: " ") { width = max(width, measure(String(word), 12.5, "PlusJakartaSans-Bold")) }
                // un titolo di più parole sta su due righe, non tre
                if title.contains(" ") { width = max(width, measure(title, 12.5, "PlusJakartaSans-Bold") * 0.66) }
            } else {
                width = max(width, measure(cell.s, 15, "PlusJakartaSans-Bold"), measure(cell.sub ?? "", 12, "PlusJakartaSans-Medium"))
            }
        }
        let columns = table.rows.first?.cells.count ?? 2
        return min(width + 3, columns <= 2 ? 150 : columns == 3 ? 104 : 78) * unit
    }

    /// Poche colonne: tutta la larghezza, voci anche su più righe.
    private var compact: some View {
        let widths = (0..<(table.rows.map(\.cells.count).max() ?? 0)).map { $0 == 0 ? 0 : width(of: $0) }
        return VStack(spacing: 0) {
            ForEach(Array(table.rows.enumerated()), id: \.offset) { index, row in
                if index > 0 { Separator() }
                HStack(alignment: .center, spacing: 12) {
                    ForEach(Array(row.cells.enumerated()), id: \.offset) { column, cell in
                        cellView(cell, head: row.head, first: column == 0, action: column == 0 ? row.action : nil)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(width: column == 0 ? nil : widths[column], alignment: .trailing)
                            .frame(maxWidth: column == 0 ? .infinity : nil, alignment: .leading)
                    }
                }
                .padding(.vertical, row.head ? 8 : 11)
                .accessibilityElement(children: .combine)
            }
        }
    }

    private var scrolling: some View {
        VStack(alignment: .leading, spacing: 8) {
            grid
            if cut, verticalSize == .regular, UIDevice.current.userInterfaceIdiom == .phone {
                Label("Gira il telefono per vedere più colonne", systemImage: "rotate.right").font(.jakarta(13, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
            }
        }
    }

    private var grid: some View {
        HStack(alignment: .top, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(table.rows.enumerated()), id: \.offset) { _, row in
                    if let cell = row.cells.first {
                        cellView(cell, head: row.head, first: true, action: row.action)
                            .lineLimit(1)
                            .padding(.trailing, 10)
                            .frame(height: row.head ? headHeight : rowHeight, alignment: .leading)
                    }
                }
            }
            .frame(maxWidth: sizeClass == .regular ? 260 : 150, alignment: .leading)
            .fixedSize(horizontal: true, vertical: false)
            Rectangle().fill(Palette.sep).frame(width: 0.75)
            // se ci sta, la tabella occupa tutta la larghezza, anche con le colonne un po' più vicine; altrimenti scorre di lato
            ViewThatFits(in: .horizontal) {
                values(gap: 11)
                values(gap: 8)
                values(gap: 5.5)
                SideScroll(arrow: false) { values(gap: 11) }.onAppear { cut = true }.onDisappear { cut = false }
            }
        }
        // le righe che separano vanno da un bordo all'altro
        .overlay(alignment: .top) {
            VStack(spacing: 0) {
                ForEach(Array(table.rows.enumerated()), id: \.offset) { index, row in
                    Color.clear.frame(height: row.head ? headHeight : rowHeight)
                        .overlay(alignment: .bottom) { if index < table.rows.count - 1 { Separator() } }
                }
            }
            .allowsHitTesting(false).accessibilityHidden(true)
        }
    }

    /// Le colonne dei valori. `gap`: spazio ai lati di ogni valore.
    private func values(gap: CGFloat) -> some View {
        ColumnsLayout(spans: table.rows.map { $0.cells.dropFirst().map { $0.span ?? 1 } }) {
            ForEach(Array(table.rows.enumerated()), id: \.offset) { _, row in
                ForEach(Array(row.cells.dropFirst().enumerated()), id: \.offset) { _, cell in
                    cellView(cell, head: row.head, first: false, action: nil)
                        .lineLimit(1).fixedSize()
                        .padding(.horizontal, gap)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .frame(height: row.head ? headHeight : rowHeight)
                }
            }
        }
    }

    @ViewBuilder private func cellView(_ cell: BlockCell, head: Bool, first: Bool, action: ActionItem?) -> some View {
        if let tap = cell.action ?? action {
            Button { model.tap(tap) } label: { face(cell, head: head, first: first, link: !head).contentShape(Rectangle()) }
                .buttonStyle(PressStyle())
                .accessibilityLabel(tap.spoken)
                .accessibilityAddTraits(cell.sorted == true ? .isSelected : [])
        } else {
            face(cell, head: head, first: first, link: false)
        }
    }

    private func face(_ cell: BlockCell, head: Bool, first: Bool, link: Bool) -> some View {
        VStack(alignment: first ? .leading : .trailing, spacing: 1) {
            iconText(cell.s)
                .font(head ? .jakarta(12.5, .bold, relativeTo: .caption) : .jakarta(15, cell.best == true || cell.bold == true || link ? .bold : .medium, relativeTo: .subheadline))
                .monospacedDigit()
                .foregroundColor(cell.sorted == true || cell.best == true || link ? Palette.ac : head || cell.mu == true ? Palette.mu : Palette.tx)
            if let sub = cell.sub { Text(sub).font(.jakarta(12, relativeTo: .caption)).monospacedDigit().foregroundColor(Palette.mu) }
        }
        .multilineTextAlignment(first ? .leading : .trailing)
    }
}

/// Celle in colonne larghe quanto serve; lo spazio che avanza si divide in parti uguali, così nessuna colonna esce dal riquadro
/// (la griglia di iOS dà a tutte la stessa larghezza, e una colonna più larga delle altre sbordava).
private struct ColumnsLayout: Layout {
    /// Riga per riga, quante colonne occupa ogni cella.
    let spans: [[Int]]

    struct Measure { var widths: [CGFloat] = []; var heights: [CGFloat] = [] }

    func makeCache(subviews: Subviews) -> Measure {
        var result = Measure(widths: Array(repeating: 0, count: spans.map { $0.reduce(0, +) }.max() ?? 0), heights: [])
        var wide: [(from: Int, span: Int, width: CGFloat)] = []
        var index = 0
        for row in spans {
            var column = 0, height: CGFloat = 0
            for span in row where index < subviews.count {
                let size = subviews[index].sizeThatFits(.unspecified)
                if span == 1 { result.widths[column] = max(result.widths[column], size.width) } else { wide.append((column, span, size.width)) }
                height = max(height, size.height)
                column += span
                index += 1
            }
            result.heights.append(height)
        }
        for cell in wide where cell.span > 0 {
            let range = cell.from..<min(cell.from + cell.span, result.widths.count)
            let missing = cell.width - result.widths[range].reduce(0, +)
            if missing > 0 { for column in range { result.widths[column] += missing / CGFloat(range.count) } }
        }
        return result
    }

    func updateCache(_ cache: inout Measure, subviews: Subviews) { cache = makeCache(subviews: subviews) }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Measure) -> CGSize {
        let natural = cache.widths.reduce(0, +)
        let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? natural
        return CGSize(width: max(natural, offered), height: cache.heights.reduce(0, +))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Measure) {
        guard !cache.widths.isEmpty else { return }
        let extra = max(0, bounds.width - cache.widths.reduce(0, +)) / CGFloat(cache.widths.count)
        var index = 0, y = bounds.minY
        for (row, height) in zip(spans, cache.heights) {
            var column = 0, x = bounds.minX
            for span in row where index < subviews.count {
                let width = cache.widths[column..<min(column + span, cache.widths.count)].reduce(0, +) + extra * CGFloat(span)
                subviews[index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(width: width, height: height))
                x += width
                column += span
                index += 1
            }
            y += height
        }
    }
}

// MARK: partita

/// Il risultato finale.
struct BannerView: View {
    let banner: BannerBlock

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 28, style: .continuous)
        VStack(spacing: 4) {
            Text(banner.title).font(.jakarta(14, .heavy, relativeTo: .subheadline)).kerning(2.2)
            Text(banner.score).font(.jakarta(60, .bold, relativeTo: .largeTitle)).kerning(-2).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
            iconText(banner.info).font(.jakarta(13.5, .medium, relativeTo: .footnote)).opacity(0.88).multilineTextAlignment(.center)
        }
        .foregroundColor(.white)
        .padding(.horizontal, 18).padding(.vertical, 20)
        .frame(maxWidth: .infinity)
        .background {
            shape.fill(LinearGradient(colors: banner.drawn == true ? [Color(uiColor: UIColor(hex: "#52677a")), Color(uiColor: UIColor(hex: "#33404d"))]
                                      : banner.won ? [Color(uiColor: UIColor(hex: "#1d9a68")), Color(uiColor: UIColor(hex: "#0c5b40"))]
                                                   : [Color(uiColor: UIColor(hex: "#d63b2e")), Color(uiColor: UIColor(hex: "#97211a"))],
                                      startPoint: .topLeading, endPoint: .bottomTrailing))
            shape.fill(RadialGradient(colors: [.white.opacity(0.22), .clear], center: .topLeading, startRadius: 0, endRadius: 260))
        }
        .overlay(shape.strokeBorder(.white.opacity(0.18), lineWidth: 1))
        .shadow(color: (banner.drawn == true ? .black : banner.won ? Palette.acFill : Palette.lossFill).opacity(0.28), radius: 18, y: 8)
        .accessibilityElement(children: .combine)
    }
}

/// La cronologia: una riga per meta, che si apre con un tocco.
struct RecapsView: View {
    let items: [RecapItem]

    var body: some View {
        VStack(spacing: 8) { ForEach(items, id: \.number) { RecapView(recap: $0) } }
    }
}

private struct RecapView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let recap: RecapItem

    private var color: Color { recap.tone == "win" ? Palette.winFill : recap.tone == "loss" ? Palette.lossFill : Palette.liveFill }

    var body: some View {
        Card(tone: .init(recap.tone), padding: 12, spacing: 10) {
            Button { model.tap(recap.toggle) } label: { head.contentShape(Rectangle()) }
                .buttonStyle(PressStyle(scale: 0.99))
                .accessibilityLabel(IconText.spoken(recap.toggle.label) + (recap.warning == true ? ", dati da controllare" : ""))
                .accessibilityValue(recap.open ? "Aperta" : "Chiusa")
            if recap.open { details }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: recap.open)
    }

    private var head: some View {
        HStack(spacing: 12) {
            Text(recap.number).font(.jakarta(16, .bold)).monospacedDigit().foregroundColor(.white)
                .frame(minWidth: Metric.small, minHeight: Metric.small).background(color, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 6) {
                    Text(recap.tag).font(.jakarta(13.5, .heavy, relativeTo: .subheadline)).kerning(0.3)
                        .foregroundColor(recap.strong ? .white : Tone.color(recap.tone) ?? Palette.tx)
                        .padding(.horizontal, recap.strong ? 9 : 0).padding(.vertical, recap.strong ? 2 : 0)
                        .background { if recap.strong { Capsule().fill(color) } }
                    if recap.warning == true { Image(systemName: "exclamationmark.triangle.fill").foregroundColor(Palette.to).font(.system(size: 13)) }
                }
                iconText(recap.info).font(.jakarta(13.5, .medium, relativeTo: .footnote)).monospacedDigit().foregroundColor(Palette.mu)
                    .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let score = recap.score { Text(score).font(.jakarta(19, .bold, relativeTo: .title3)).monospacedDigit().foregroundColor(Palette.tx).fixedSize() }
            Chevron(open: recap.open)
        }
    }

    @ViewBuilder private var details: some View {
        if !recap.events.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array(recap.events.enumerated()), id: \.offset) { _, event in EventLine(text: event) }
            }
        }
        if let extra = recap.extra { iconText(extra).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
        if !recap.chips.isEmpty {
            FlowLayout(spacing: 6) {
                ForEach(Array(recap.chips.enumerated()), id: \.offset) { _, chip in
                    ItemButton(item: chip) {
                        iconText(chip.label).font(.jakarta(13, .semibold, relativeTo: .footnote)).foregroundColor(Palette.tx)
                            .padding(.horizontal, 11).frame(minHeight: 34).background(Palette.fill, in: Capsule())
                    }
                }
            }
        }
        if let edit = recap.edit { ActionButton(item: edit, look: .link) }
    }
}

/// Un evento di gioco: l'icona colorata a sinistra e la frase.
struct EventLine: View {
    let text: String

    var body: some View {
        let parts = IconText.split(text)
        HStack(alignment: .firstTextBaseline, spacing: 9) {
            Image(systemName: parts.symbol ?? "circle.fill").font(.system(size: parts.symbol == nil ? 5 : 13, weight: .semibold))
                .foregroundColor(EventLine.color(parts.symbol)).frame(width: 18)
                .accessibilityHidden(true)
            iconText(parts.symbol == nil ? text : parts.text).font(.jakarta(14.5, .medium, relativeTo: .subheadline)).foregroundColor(Palette.tx)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    static func color(_ symbol: String?) -> Color {
        switch symbol {
        case IconText.symbols["target"]: return Palette.win
        case IconText.symbols["turn"]: return Palette.to
        case IconText.symbols["shield"]: return Palette.df
        case IconText.symbols["xc"], IconText.symbols["med"]: return Palette.loss
        default: return Palette.mu
        }
    }
}

struct EntryRow: View {
    let entry: EntryBlock
    var first = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !first { Separator() }
            HStack(alignment: .center, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    (entry.runs.map { runsText($0, size: 15) } ?? iconText(entry.s, tint: Palette.ac))
                        .font(.jakarta(15, .medium)).foregroundColor(Palette.tx).fixedSize(horizontal: false, vertical: true)
                    if let detail = entry.detail { iconText(detail).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                ForEach(Array((entry.actions ?? []).enumerated()), id: \.offset) { _, action in
                    ItemButton(item: action) {
                        Group {
                            if let symbol = arrow(action.label) { Image(systemName: symbol).font(.system(size: 14, weight: .bold)).frame(width: 38) }
                            else { iconText(action.label).font(.jakarta(14, .semibold)).padding(.horizontal, 13) }
                        }
                        .foregroundColor(Palette.ac).frame(minHeight: Metric.small).background(Palette.fill, in: Capsule())
                    }
                    .fixedSize()
                }
                if let remove = entry.remove { RemoveButton(item: remove) }
            }
        }
    }

    private func arrow(_ label: String) -> String? { label == "↑" ? "arrow.up" : label == "↓" ? "arrow.down" : nil }
}

struct RemoveButton: View {
    let item: ActionItem
    var body: some View {
        ItemButton(item: item) {
            Image(systemName: "trash").font(.system(size: 14, weight: .semibold)).foregroundColor(Palette.loss)
                .frame(width: Metric.small, height: Metric.small).background(Palette.lossFill.opacity(0.12), in: Circle())
        }
    }
}

// MARK: giocatori

struct PlayerRow: View {
    @EnvironmentObject private var model: AppModel
    let player: PlayerBlock
    var first = false

    /// Come nella PWA: di solito nome, ruolo e numero; i comandi compaiono con «Modifica».
    private var editing: Bool { model.view?.editing ?? false }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if !first { Separator(inset: 54) }
            HStack(spacing: 14) {
                if let photo = player.photo, editing {
                    ItemButton(item: photo) {
                        Avatar(image: photo.image, text: player.initial).overlay(alignment: .bottomTrailing) {
                            Image(systemName: "camera.fill").font(.system(size: 8, weight: .bold)).foregroundColor(.white)
                                .frame(width: 17, height: 17).background(Palette.acFill, in: Circle())
                        }
                    }
                } else {
                    Avatar(image: player.photo?.image, text: player.initial)
                }
                if editing {
                    if let num = player.num { AnyField(field: num).frame(width: 60) }
                    if let field = player.field { AnyField(field: field) } else { name }
                    if let remove = player.remove { RemoveButton(item: remove) }
                } else if let open = player.open {
                    Button { model.tap(open) } label: {
                        HStack(spacing: 12) {
                            name
                            if let num = player.num?.value, !num.isEmpty {
                                Text(num).font(.jakarta(15, .bold)).monospacedDigit()
                                    .foregroundColor(player.duplicate == true ? Palette.loss : Palette.mu)
                            }
                            Chevron()
                        }
                        .frame(minHeight: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(PressStyle(scale: 0.99))
                    .accessibilityLabel(open.spoken)
                    .accessibilityValue([player.num.map { $0.value.isEmpty ? "" : "numero " + $0.value } ?? "", player.summary ?? ""].filter { !$0.isEmpty }.joined(separator: ", "))
                    .contextMenu {
                        if let remove = player.remove {
                            Button(role: .destructive) { model.tap(remove) } label: { Label(remove.spoken, systemImage: "trash") }
                        }
                    }
                } else {
                    name
                }
            }
            if editing, !player.groups.isEmpty { GroupsView(groups: player.groups) }
        }
    }

    private var name: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(player.name).font(.jakarta(16.5, .semibold)).foregroundColor(Palette.tx)
            if let summary = player.summary, !summary.isEmpty { iconText(summary).font(.jakarta(13, relativeTo: .footnote)).foregroundColor(Palette.mu) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct HeroView: View {
    let hero: HeroBlock

    var body: some View {
        VStack(spacing: 12) {
            if let photo = hero.photo {
                ItemButton(item: photo) {
                    Avatar(image: photo.image, text: hero.number, size: 104)
                        .overlay(Circle().strokeBorder(LinearGradient(colors: [Palette.ac, Palette.ac.opacity(0.2)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 2.5))
                        .overlay(alignment: .bottomTrailing) {
                            Image(systemName: "camera.fill").font(.system(size: 13, weight: .bold)).foregroundColor(.white)
                                .frame(width: 32, height: 32).background(Palette.acFill, in: Circle())
                                .overlay(Circle().strokeBorder(Palette.bg, lineWidth: 3))
                        }
                }
            } else {
                Avatar(image: nil, text: hero.number, size: 104)
            }
            VStack(spacing: 3) {
                Text(hero.name).font(.jakarta(28, .bold, relativeTo: .title)).kerning(-0.8).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                iconText(hero.sub).font(.jakarta(14.5, relativeTo: .subheadline)).foregroundColor(Palette.mu)
            }
            .multilineTextAlignment(.center)
            if let remove = hero.remove { ActionButton(item: remove, look: .link) }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 6)
    }
}

// MARK: analisi

/// L'azione passo per passo: un filo verticale con il tempo e ciò che è successo.
struct StepsView: View {
    let steps: StepsBlock

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(Array(steps.groups.enumerated()), id: \.offset) { _, group in
                VStack(alignment: .leading, spacing: 2) {
                    iconText(group.title, tint: Palette.ac).font(.jakarta(13, .bold, relativeTo: .footnote)).foregroundColor(Palette.mu).padding(.bottom, 4)
                    ForEach(Array(group.items.enumerated()), id: \.offset) { _, step in row(step) }
                }
            }
        }
    }

    private func row(_ step: StepsBlock.Step) -> some View {
        let now = step.action.state == "now", color = Self.color(step.kind)
        return ItemButton(item: step.action) {
            HStack(spacing: 12) {
                Text(step.n).font(.jakarta(12, .bold, relativeTo: .caption)).monospacedDigit()
                    .foregroundColor(now ? .white : color)
                    .frame(width: 27, height: 27)
                    .background(now ? color : color.opacity(0.15), in: Circle())
                iconText(step.action.label).font(.jakarta(14.5, now ? .bold : .medium, relativeTo: .subheadline)).foregroundColor(Palette.tx)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text(step.time).font(.jakarta(12.5, .medium, relativeTo: .caption)).monospacedDigit().foregroundColor(Palette.mu)
            }
            .padding(.horizontal, 8).padding(.vertical, 7)
            .background(now ? Palette.fill : .clear, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .opacity(step.action.state == "next" ? 0.55 : 1)
        }
    }

    private static func color(_ kind: String?) -> Color {
        switch kind {
        case "goal": return Palette.winFill
        case "to": return Palette.to
        case "def": return Palette.df
        default: return Palette.mu
        }
    }
}

struct ZonesView: View {
    let zones: ZonesBlock

    var body: some View {
        HStack(spacing: 6) {
            ForEach(Array(zones.items.enumerated()), id: \.offset) { _, zone in
                VStack(spacing: 2) {
                    Text(zone.value).font(.jakarta(20, .bold, relativeTo: .title3)).monospacedDigit().foregroundColor(Palette.tx)
                    Text(zone.label).font(.jakarta(12, .medium, relativeTo: .caption)).foregroundColor(Palette.mu).lineLimit(1).minimumScaleFactor(0.7)
                }
                .padding(.vertical, 10).frame(maxWidth: .infinity)
                .background(color(zone.kind).opacity(0.16), in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(zones.label)
    }

    private func color(_ kind: String) -> Color { kind == "za" ? Palette.winFill : kind == "zd" ? Palette.lossFill : Palette.liveFill }
}

struct ScaleView: View {
    let scale: ScaleBlock

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 8) {
                Text(scale.from)
                HStack(spacing: 3) {
                    ForEach(Array(scale.steps.enumerated()), id: \.offset) { _, step in
                        RoundedRectangle(cornerRadius: 4).fill(Palette.heat(scale.dot).opacity(step)).frame(width: 26, height: 12)
                    }
                }
                .accessibilityHidden(true)
                Text(scale.to)
            }
            if let note = scale.note { Text(note) }
        }
        .font(.jakarta(12.5, relativeTo: .caption)).foregroundColor(Palette.mu)
    }
}

struct LegendView: View {
    let items: [LegendItem]

    var body: some View {
        FlowLayout(spacing: 12) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                HStack(spacing: 6) {
                    RoundedRectangle(cornerRadius: 4).fill(color(item.color)).frame(width: 13, height: 13)
                    iconText(item.label).font(.jakarta(12.5, .medium, relativeTo: .caption)).foregroundColor(Palette.mu)
                }
            }
        }
    }

    private func color(_ name: String) -> Color {
        if name.hasPrefix("#") { return Palette.hex(name) ?? Palette.mu }
        switch name {
        case "hef3": return Palette.winFill
        case "hef2": return Palette.color("#8cc63f", "#a4d65e")
        case "hef1": return Palette.color("#f0a030", "#ffb340")
        case "hef0": return Palette.lossFill
        default: return Color.drawing(name) ?? Palette.mu
        }
    }
}

// MARK: aiuto e schermate vuote

struct HelpRow: View {
    let help: HelpBlock

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: help.icon.flatMap { IconText.symbols[$0] } ?? "info.circle").font(.system(size: 16, weight: .semibold)).foregroundColor(Palette.ac)
                .frame(width: 36, height: 36).background(Palette.acFill.opacity(0.15), in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(help.title).font(.jakarta(16.5, .bold)).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                iconText(help.text).font(.jakarta(14.5, relativeTo: .subheadline)).foregroundColor(Palette.mu).lineSpacing(2).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 5)
    }
}

struct EmptyStateView: View {
    let empty: EmptyBlock

    var body: some View {
        if empty.card { Card(padding: 26) { content } } else { content.padding(.vertical, 12) }
    }

    private var content: some View {
        VStack(spacing: 14) {
            if let symbol = empty.icon.flatMap({ IconText.symbols[$0] }) {
                Image(systemName: symbol).font(.system(size: 30, weight: .semibold)).foregroundColor(Palette.ac)
                    .frame(width: 76, height: 76).background(Palette.acFill.opacity(0.15), in: Circle()).accessibilityHidden(true)
            }
            VStack(spacing: 6) {
                iconText(empty.title).font(.jakarta(21, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
                iconText(empty.text).font(.jakarta(15, relativeTo: .subheadline)).foregroundColor(Palette.mu).lineSpacing(2)
            }
            .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            if !empty.steps.isEmpty { StepList(steps: empty.steps.map { ($0.n, $0.title, $0.text, $0.done == true) }) }
            ForEach(Array(empty.items.enumerated()), id: \.offset) { _, item in ActionButton(item: item, look: .big) }
        }
        .frame(maxWidth: .infinity)
    }
}

/// I passi per cominciare, numerati; quelli fatti hanno la spunta.
struct StepList: View {
    let steps: [(n: String, title: String, text: String, done: Bool)]

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(Array(steps.enumerated()), id: \.offset) { _, step in
                HStack(alignment: .top, spacing: 12) {
                    Group {
                        if step.done { Image(systemName: "checkmark").font(.system(size: 13, weight: .bold)) }
                        else { Text(step.n).font(.jakarta(14, .bold)) }
                    }
                    .foregroundColor(step.done ? .white : Palette.ac)
                    .frame(width: 30, height: 30).background(step.done ? Palette.acFill : Palette.acFill.opacity(0.15), in: Circle())
                    VStack(alignment: .leading, spacing: 1) {
                        Text(step.title).font(.jakarta(16, .semibold)).foregroundColor(Palette.tx)
                        if !step.text.isEmpty { iconText(step.text).font(.jakarta(13.5, relativeTo: .footnote)).foregroundColor(Palette.mu) }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 4)
    }
}

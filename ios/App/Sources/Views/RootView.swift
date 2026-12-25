import SwiftUI
import UIKit
import UltimateCore

struct RootView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        if let error = model.startError {
            VStack(spacing: 16) {
                Image(systemName: "exclamationmark.triangle.fill").font(.system(size: 34, weight: .semibold)).foregroundColor(Palette.loss)
                Text("L’app non riesce ad avviarsi. I tuoi dati non sono stati toccati.").font(.jakarta(18, .bold)).multilineTextAlignment(.center)
                Text(error).font(.footnote).foregroundColor(Palette.mu).textSelection(.enabled)
                Button { model.start() } label: {
                    Text("Riprova").font(.jakarta(17, .semibold)).foregroundColor(.white).padding(.horizontal, 30).frame(minHeight: Metric.main)
                        .background(AccentFill.gradient, in: Capsule())
                }
                .buttonStyle(PressStyle())
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(PageBackground())
        } else if let view = model.view {
            MainView(view: view)
        } else {
            ZStack {
                PageBackground()
                ProgressView().accessibilityLabel("Carico i dati…")
            }
        }
    }
}

private struct MainView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.horizontalSizeClass) private var sizeClass
    let view: ViewSnapshot

    var body: some View {
        content
            .tint(Palette.ac)
            .overlay(alignment: .top) {
                if view.modal == nil, let toast = model.toast { ToastView(toast: toast).padding(.top, 52) }
            }
            .animation(.spring(response: 0.35, dampingFraction: 0.85), value: model.toast)
            .sheet(isPresented: Binding(
                get: { model.view?.modal != nil },
                set: { shown in if !shown, let modal = model.view?.modal, let dismiss = modal.dismiss { model.act(dismiss, modal.value) } })) {
                    ModalView().environmentObject(model).modifier(fieldMode)
            }
            .modifier(fieldMode)
    }

    /// «Modalità campo» della PWA: testo più grande a scelta (in aggiunta a quello di iOS). I fogli non la ereditano.
    private var fieldMode: FieldMode {
        FieldMode(textSize: view.textSize ?? 0, highContrast: view.highContrast ?? false, reducedEffects: view.reducedEffects ?? false)
    }

    @ViewBuilder private var content: some View {
        if view.tabs.isEmpty {
            NavigationStack { ScreenView(view: view) }
        } else {
            TabView(selection: Binding(get: { view.tab }, set: { model.act("tab", $0) })) {
                ForEach(Array(view.tabs.enumerated()), id: \.offset) { _, tab in
                    NavigationStack {
                        if tab.v == view.tab { ScreenView(view: view) } else {
                            // la barra nasce già con il titolo grande: se comparisse dopo, iOS lo mostrerebbe ridotto fino al primo scorrimento
                            PageBackground().navigationTitle(IconText.spoken(tab.label))
                                .navigationBarTitleDisplayMode(!view.inGame && tab.v != "all" && sizeClass != .regular ? .large : .inline)
                        }
                    }
                    .tabItem { Label(IconText.spoken(tab.label), systemImage: Self.symbol(tab.v)) }
                    .tag(tab.v ?? "")
                }
            }
            // le schede della partita e quelle generali sono due barre diverse
            .id(view.inGame)
        }
    }

    private static func symbol(_ tab: String?) -> String {
        switch tab {
        case "home": return "trophy.fill"
        case "all": return "chart.line.uptrend.xyaxis"
        case "team": return "person.2.fill"
        case "set": return "gearshape.fill"
        case "game": return "opticaldisc.fill"
        default: return "chart.bar.fill"
        }
    }
}

private struct ScreenView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.horizontalSizeClass) private var sizeClass
    let view: ViewSnapshot

    var body: some View {
        Group {
            if view.name == "home", let home = view.home {
                HomeView(home: home, notices: view.notices ?? [])
            } else if view.name == "live", let live = view.live {
                LiveView(live: live, notices: view.notices ?? [])
            } else {
                DocumentView(view: view)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .background(PageBackground())
        // su iPad il titolo grande sta nella pagina, allineato al contenuto: quello di iOS resterebbe sul bordo dello schermo
        .environment(\.pageTitle, large && sizeClass == .regular ? title : nil)
        .navigationTitle(large && sizeClass == .regular ? "" : title)
        .navigationBarTitleDisplayMode(large && sizeClass != .regular ? .large : .inline)
        .toolbar { bar }
        .modifier(EdgeSwipeBack(enabled: view.header != nil || view.back != nil, action: goBack))
    }

    private func goBack() {
        if view.header != nil { model.act("back") } else if let back = view.back { model.tap(back) }
    }

    @ToolbarContentBuilder private var bar: some ToolbarContent {
        // la tastiera si chiude anche con un tasto: copre la barra delle schede
        ToolbarItemGroup(placement: .keyboard) {
            Spacer()
            Button("Fine") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }
        }
        if view.header != nil || view.back != nil {
            ToolbarItem(placement: .navigationBarLeading) {
                Button(action: goBack) {
                    if view.header == nil, view.back?.label == "Annulla" { Text("Annulla") }
                    else { Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)) }
                }
                .accessibilityLabel(view.back?.spoken ?? "Indietro")
            }
        }
        if let header = view.header {
            ToolbarItem(placement: .principal) { ScoreBar(header: header) }
            ToolbarItem(placement: .navigationBarTrailing) {
                Menu {
                    Button { model.act("fldm") } label: { Label("Modalità campo", systemImage: "sun.max") }
                    Button { model.act("help") } label: { Label("Come funziona", systemImage: "info.circle") }
                } label: {
                    Image(systemName: "ellipsis").font(.system(size: 16, weight: .semibold))
                }
                .accessibilityLabel("Altro: modalità campo e aiuto")
            }
        }
        if view.header == nil, let edit = view.edit {
            ToolbarItem(placement: .navigationBarTrailing) { Button(edit.label) { model.tap(edit) }.fontWeight(.semibold) }
        }
    }

    /// Titolo grande nelle schede e nel modulo «Nuova partita»; la pagina di un evento e la scheda di un giocatore hanno il loro.
    /// Con i livelli fissi in alto il titolo resta piccolo: sotto di loro quello grande sbiadirebbe.
    private var large: Bool { view.header == nil && (view.back == nil || view.back?.label == "Annulla") && !hasLevels }

    private var hasLevels: Bool {
        view.blocks.contains { if case .buttons("levels", _) = $0 { return true } else { return false } }
    }

    private var title: String {
        if let header = view.header { return header.name }
        if let back = view.back { return back.label == "Annulla" ? "Nuova partita" : "" }
        return view.tabs.first { $0.v == view.tab }.map { IconText.spoken($0.label) } ?? ""
    }
}

/// Una schermata a componenti: i livelli restano fissi in alto, il tasto principale fisso in basso.
private struct DocumentView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var verticalSize
    let view: ViewSnapshot

    var body: some View {
        let parts = Parts(view.blocks)
        ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 14) {
                    PageTitle()
                    if let header = view.header { GameLine(header: header) }
                    if let notices = view.notices, !notices.isEmpty { BlocksView(blocks: notices) }
                    BlocksView(blocks: parts.body)
                    if view.tab == "set" && view.header == nil { DeviceSettingsView() }
                }
                .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 24)
                .frame(maxWidth: sizeClass == .regular || verticalSize == .compact ? 900 : 720)
                .frame(maxWidth: .infinity)
                .id("inizio")
            }
            // un altro livello o un'altra sezione è un'altra pagina: si riparte dall'inizio
            .onChange(of: parts.place) { _ in proxy.scrollTo("inizio", anchor: .top) }
        }
        .pinned(.top) {
            if !parts.levels.isEmpty {
                SegmentedBar(items: parts.levels, floating: true, height: verticalSize == .compact ? Metric.small : Metric.regular)
                    .frame(maxWidth: 460).padding(.horizontal, 16).padding(.vertical, verticalSize == .compact ? 4 : 8)
            }
        }
        .pinned(.bottom) {
            if !parts.actions.isEmpty {
                VStack(spacing: 8) {
                    ForEach(Array(parts.actions.enumerated()), id: \.offset) { ActionButton(item: $0.element, look: .big) }
                }
                .frame(maxWidth: 560).padding(.horizontal, 16).padding(.top, 6).padding(.bottom, 10)
            }
        }
    }

    private struct Parts {
        var levels: [ActionItem] = []
        var actions: [ActionItem] = []
        var body: [Block] = []
        /// dove si è: il livello acceso e, dentro, la sezione accesa
        var place: [String] {
            let sections = body.flatMap { block -> [ActionItem] in if case .buttons("nav", let items) = block { return items } else { return [] } }
            return (levels + sections).filter(\.isOn).map(\.label)
        }

        init(_ blocks: [Block]) {
            for block in blocks {
                if case .buttons(let style, let items) = block {
                    if style == "levels", levels.isEmpty { levels = items; continue }
                    if !items.isEmpty, items.allSatisfy({ $0.look == "stick" }) { actions += items; continue }
                }
                body.append(block)
            }
        }
    }
}

/// Il titolo grande della schermata, quando non è nella barra di iOS (iPad).
struct PageTitle: View {
    @Environment(\.pageTitle) private var title

    var body: some View {
        if let title, !title.isEmpty {
            Text(title).font(.jakarta(34, .bold, relativeTo: .largeTitle)).kerning(-0.9).foregroundColor(Palette.tx)
                .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 4)
                .accessibilityAddTraits(.isHeader)
        }
    }
}

/// Nome e contesto della partita sotto la barra, nelle schermate a componenti.
private struct GameLine: View {
    let header: GameHeader

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(header.name).font(.jakarta(24, .bold, relativeTo: .title2)).kerning(-0.6).foregroundColor(Palette.tx).accessibilityAddTraits(.isHeader)
            iconText((header.info + [header.status]).joined(separator: " · ")).font(.jakarta(13.5, .medium, relativeTo: .footnote)).foregroundColor(Palette.mu)
                .accessibilityLabel((header.info + [header.status]).map(IconText.spoken).joined(separator: ", "))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 2)
    }
}

/// Il punteggio nella barra: sempre in vista. Noi avanti: lime. Loro avanti: corallo.
struct ScoreBar: View {
    @Environment(\.verticalSizeClass) private var verticalSize
    let header: GameHeader

    /// di lato la barra di iOS è più bassa
    private var short: Bool { verticalSize == .compact }

    var body: some View {
        HStack(spacing: 9) {
            label("NOI")
            HStack(spacing: 7) {
                number(header.us, header.us > header.them ? Palette.lime : .white)
                Text("–").foregroundColor(.white.opacity(0.5))
                number(header.them, header.them > header.us ? Palette.coral : .white)
            }
            .font(.jakarta(short ? 18 : 23, .bold, relativeTo: .headline)).kerning(-0.5).monospacedDigit()
            label("LORO")
        }
        .lineLimit(1).fixedSize()
        .padding(.horizontal, 16).frame(height: short ? 30 : 42)
        .background(Palette.ink, in: Capsule())
        .overlay(Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 1))
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .animation(.easeOut(duration: 0.25), value: header.us)
        .animation(.easeOut(duration: 0.25), value: header.them)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Punteggio: noi \(header.us), loro \(header.them)")
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.jakarta(11, .bold, relativeTo: .caption2)).kerning(0.8).foregroundColor(.white.opacity(0.62))
    }
    private func number(_ value: Int, _ color: Color) -> some View {
        Text("\(value)").foregroundColor(color).contentTransition(.numericText())
    }
}

/// Si torna indietro strisciando dal bordo sinistro, come nelle altre app.
private struct EdgeSwipeBack: ViewModifier {
    let enabled: Bool
    let action: () -> Void

    func body(content: Content) -> some View {
        content.simultaneousGesture(DragGesture(minimumDistance: 24, coordinateSpace: .global).onEnded { drag in
            guard enabled, drag.startLocation.x < 22, drag.translation.width > 80, abs(drag.translation.height) < 60 else { return }
            action()
        })
    }
}

// MARK: fogli

/// Il pannello che il motore ha aperto: scelta di un giocatore, conferma, riepilogo, aiuto…
/// Le scelte brevi occupano solo lo spazio che serve, così la partita resta visibile dietro.
private struct ModalView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.fieldReducedEffects) private var reducedEffects
    @State private var height: CGFloat = 320
    @State private var wide = false
    @State private var last: Modal?

    var body: some View {
        // mentre il foglio si chiude il motore non ha più nulla da dire: resta l'ultimo contenuto
        let modal = model.view?.modal ?? last
        Group {
            if let modal {
                if modal.kind == "sheet" || modal.kind == "confirm" { short(modal) } else { full(modal) }
            }
        }
        .environment(\.inSheet, true)
        .environment(\.wideSheet, wide)
        .tint(Palette.ac)
        .overlay(alignment: .top) {
            if model.view?.modal != nil, let toast = model.toast { ToastView(toast: toast).padding(.top, 14) }
        }
        .onAppear { last = model.view?.modal }
        .onChange(of: model.view?.modal) { value in if let value { last = value } }
        .interactiveDismissDisabled(modal != nil && modal?.dismiss == nil)
    }

    private func short(_ modal: Modal) -> some View {
        ScrollView {
            VStack(spacing: 14) {
                if let tag = modal.tag { ModalTag(tag: tag).padding(.bottom, -4) }
                Text(IconText.spoken(modal.title)).font(.jakarta(20, .bold, relativeTo: .title3)).kerning(-0.4).foregroundColor(Palette.tx)
                    .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, 12).accessibilityAddTraits(.isHeader)
                if modal.kind == "confirm" { confirmBody(modal) } else { sheetBody(modal.blocks) }
            }
            .padding(.horizontal, 18).padding(.top, 30).padding(.bottom, 14)
            .frame(maxWidth: 620).frame(maxWidth: .infinity)
            .background(GeometryReader { proxy in Color.clear.preference(key: ContentSizeKey.self, value: proxy.size) })
        }
        // il vetro del foglio lascia passare i colori di dietro: un velo li calma, i nomi si leggono meglio
        .background(Palette.bg.opacity(reducedEffects ? 1 : 0.62).ignoresSafeArea())
        .scrollDismissesKeyboard(.interactively)
        .onPreferenceChange(ContentSizeKey.self) { size in
            guard size.height > 0 else { return }
            height = size.height
            wide = size.width >= 500
        }
        .presentationDetents([.height(height), .large])
        .presentationDragIndicator(.visible)
    }

    @ViewBuilder private func confirmBody(_ modal: Modal) -> some View {
        ForEach(Array(modal.blocks.enumerated()), id: \.offset) { _, block in
            if case .text(let text) = block { lead(text) } else { BlockView(block: block) }
        }
    }

    /// La frase sotto al titolo è centrata come il titolo, in ogni foglio.
    @ViewBuilder private func sheetBody(_ blocks: [Block]) -> some View {
        if case .text(let text)? = blocks.first {
            lead(text)
            BlocksView(blocks: Array(blocks.dropFirst()))
        } else {
            BlocksView(blocks: blocks)
        }
    }

    private func lead(_ text: TextBlock) -> some View {
        iconText(text.s).font(.jakarta(15.5)).foregroundColor(Palette.mu).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
    }

    private func full(_ modal: Modal) -> some View {
        NavigationStack {
            ScrollView {
                BlocksView(blocks: Self.contents(of: modal))
                    .padding(.horizontal, 18).padding(.vertical, 12)
                    .frame(maxWidth: 720).frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle(IconText.spoken(modal.title))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if let dismiss = modal.dismiss {
                    ToolbarItem(placement: .cancellationAction) { Button("Chiudi") { model.act(dismiss, modal.value) } }
                }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Fine") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }
                }
            }
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
    }

    /// Il tasto che chiude c'è già nella barra; nel riassunto le azioni stanno insieme su una riga.
    private static func contents(of modal: Modal) -> [Block] {
        guard modal.kind == "help" || modal.kind == "report" else { return modal.blocks }
        var actions: [ActionItem] = [], rest: [Block] = []
        for block in modal.blocks {
            if case .buttons(_, let items) = block {
                if items.count == 1, items[0].a == modal.dismiss || (modal.kind == "help" && items[0].look == "link") { continue }
                if modal.kind == "report", rest.isEmpty { actions += items; continue }
            }
            rest.append(block)
        }
        return actions.isEmpty ? rest : [.buttons(style: "row", items: actions)] + rest
    }
}

/// In cima a una scelta: che cosa si sta registrando, con il colore del tasto appena toccato.
private struct ModalTag: View {
    let tag: Modal.Tag

    var body: some View {
        iconText(tag.text).font(.jakarta(14.5, .bold, relativeTo: .subheadline)).foregroundColor(colors.ink)
            .padding(.horizontal, 14).padding(.vertical, 6).background(colors.fill, in: Capsule())
            .accessibilityLabel(IconText.spoken(tag.text))
    }

    private var colors: (fill: Color, ink: Color) {
        switch tag.kind {
        case "goal": return (Palette.lime, Palette.limeInk)
        case "to": return (Palette.turnover, Palette.turnoverInk)
        case "def": return (Palette.defence, .white)
        default: return (Palette.conceded, .white)
        }
    }
}

private struct ContentSizeKey: PreferenceKey {
    static let defaultValue: CGSize = .zero
    static func reduce(value: inout CGSize, nextValue: () -> CGSize) {
        let next = nextValue()
        value = CGSize(width: max(value.width, next.width), height: max(value.height, next.height))
    }
}

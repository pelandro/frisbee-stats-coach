import SwiftUI
import UIKit
import UltimateCore

struct RootView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        if let error = model.startError {
            VStack(spacing: 14) {
                Image(systemName: "exclamationmark.triangle").font(.largeTitle)
                Text("L’app non riesce ad avviarsi. I tuoi dati non sono stati toccati.").multilineTextAlignment(.center)
                Text(error).font(.footnote).foregroundStyle(.secondary).textSelection(.enabled)
                Button("Riprova") { model.start() }.buttonStyle(.borderedProminent)
            }
            .padding(24)
        } else if let view = model.view {
            MainView(view: view)
        } else {
            ProgressView("Carico i dati…")
        }
    }
}

private struct MainView: View {
    @EnvironmentObject private var model: AppModel
    let view: ViewSnapshot

    var body: some View {
        content
            .overlay(alignment: .top) {
                if view.modal == nil, let toast = model.toast { ToastView(toast: toast).padding(.top, 6) }
            }
            .animation(.easeInOut(duration: 0.2), value: model.toast)
            .sheet(isPresented: Binding(
                get: { model.view?.modal != nil },
                set: { shown in if !shown, let dismiss = model.view?.modal?.dismiss { model.act(dismiss) } })) {
                    ModalView().environmentObject(model)
            }
            // «Modalità campo» della PWA: testo più grande a scelta (in aggiunta a quello di iOS)
            .modifier(FieldMode(textSize: view.textSize ?? 0, highContrast: view.highContrast ?? false,
                                reducedEffects: view.reducedEffects ?? false))
    }

    @ViewBuilder private var content: some View {
        if view.tabs.isEmpty {
            NavigationStack { ScreenView(view: view) }
        } else {
            TabView(selection: Binding(get: { view.tab }, set: { model.act("tab", $0) })) {
                ForEach(Array(view.tabs.enumerated()), id: \.offset) { _, tab in
                    NavigationStack {
                        if tab.v == view.tab { ScreenView(view: view) } else { Color.clear }
                    }
                    .tabItem { Label(tab.label, systemImage: Self.symbol(tab.v)) }
                    .tag(tab.v ?? "")
                }
            }
        }
    }

    private static func symbol(_ tab: String?) -> String {
        switch tab {
        case "home": return "sportscourt"
        case "all": return "chart.bar"
        case "team": return "person.3"
        case "set": return "gearshape"
        case "game": return "flag.2.crossed"
        default: return "chart.xyaxis.line"
        }
    }
}

private struct ScreenView: View {
    @EnvironmentObject private var model: AppModel
    let view: ViewSnapshot

    var body: some View {
        Group {
            if view.name == "home", let home = view.home {
                HomeView(home: home, notices: view.notices ?? [])
            } else if view.name == "live", let live = view.live {
                LiveView(live: live, notices: view.notices ?? [])
            } else {
                ScrollView {
                    VStack(spacing: 12) {
                        if let header = view.header { ScoreHeader(header: header) }
                        BlocksView(blocks: view.notices ?? [])
                        BlocksView(blocks: view.blocks)
                        if view.tab == "set" && view.header == nil { DeviceSettingsView() }
                    }
                    .padding(16)
                    .frame(maxWidth: 720)
                    .frame(maxWidth: .infinity)
                }
                .scrollDismissesKeyboard(.interactively)
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(view.header == nil ? .automatic : .inline)
        .toolbar {
            // la tastiera si chiude anche con un tasto: copre la barra delle schede
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Fine") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }
            }
            if view.header != nil {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button { model.act("back") } label: { Label("Partite", systemImage: "chevron.left") }
                        .labelStyle(.titleAndIcon)
                }
                ToolbarItemGroup(placement: .navigationBarTrailing) {
                    Button { model.act("fldm") } label: { Image(systemName: "sun.max") }
                        .accessibilityLabel("Modalità campo: contrasto e dimensione del testo")
                    Button { model.act("help") } label: { Image(systemName: "info.circle") }
                        .accessibilityLabel("Come funziona")
                }
            }
        }
    }

    private var title: String {
        if let header = view.header { return header.name }
        return view.tabs.first { $0.v == view.tab }?.label ?? ""
    }
}

struct ScoreHeader: View {
    let header: GameHeader

    var body: some View {
        VStack(spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                Text("NOI").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Text("\(header.us)").foregroundStyle(header.us > header.them ? Color.accentColor : Color.primary)
                Text("–").foregroundStyle(.secondary)
                Text("\(header.them)").foregroundStyle(header.them > header.us ? Color.accentColor : Color.primary)
                Text("LORO").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            }
            .font(.system(.largeTitle, design: .rounded).weight(.heavy).monospacedDigit())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Punteggio: noi \(header.us), loro \(header.them)")
            Text((header.info + [header.status]).joined(separator: " · "))
                .font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
    }
}

/// Il pannello che il motore ha aperto: scelta di un giocatore, conferma, riepilogo, aiuto…
private struct ModalView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 12) {
                    BlocksView(blocks: model.view?.modal?.blocks ?? [])
                }
                .padding(16)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle(model.view?.modal?.title ?? "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if let dismiss = model.view?.modal?.dismiss {
                    ToolbarItem(placement: .cancellationAction) { Button("Chiudi") { model.act(dismiss) } }
                }
            }
        }
        .overlay(alignment: .top) {
            if let toast = model.toast { ToastView(toast: toast).padding(.top, 6) }
        }
        .presentationDetents([.medium, .large])
        .interactiveDismissDisabled(model.view?.modal?.dismiss == nil)
    }
}

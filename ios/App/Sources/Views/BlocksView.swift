import SwiftUI
import UltimateCore

/// Disegna con controlli di iOS una schermata che il motore descrive a blocchi (titoli, testi, tasti, campi, tabelle, grafici).
struct BlocksView: View {
    let blocks: [Block]

    var body: some View {
        ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in
            BlockView(block: block)
        }
    }
}

struct BlockView: View {
    let block: Block

    var body: some View {
        switch block {
        case .heading(let text):
            Text(text).font(.title3.weight(.bold)).accessibilityAddTraits(.isHeader)
                .frame(maxWidth: .infinity, alignment: .leading).padding(.top, 6)
        case .text(let text):
            Text(text).font(.subheadline).foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
        case .buttons(let style, let items):
            ButtonsView(style: style, items: items)
        case .field(let field):
            if field.kind == "date" || field.kind == "time" { DateTimeField(field: field) }
            else { FieldView(field: field).id(field.id) }
        case .table(let rows):
            TableView(rows: rows)
        case .card(let inner):
            // `AnyView` interrompe la ricorsione dei tipi: un riquadro può contenere altri blocchi
            AnyView(Card { BlocksView(blocks: inner) })
        case .drawing(let drawing):
            DrawingView(drawing: drawing)
        }
    }
}

private struct ButtonsView: View {
    let style: String
    let items: [ActionItem]

    var body: some View {
        switch style {
        case "stack":
            VStack(spacing: 8) { ForEach(Array(items.enumerated()), id: \.offset) { ActionButton(item: $0.element) } }
        case "segmented" where items.count <= 4:
            HStack(spacing: 6) { ForEach(Array(items.enumerated()), id: \.offset) { ActionButton(item: $0.element) } }
        default:
            LazyVGrid(columns: [GridItem(.adaptive(minimum: style == "chips" ? 92 : 140), spacing: 8)], spacing: 8) {
                ForEach(Array(items.enumerated()), id: \.offset) { ActionButton(item: $0.element) }
            }
        }
    }
}

struct FieldView: View {
    @EnvironmentObject private var model: AppModel
    let field: FieldBlock
    @State private var text = ""
    @State private var committed = ""
    @FocusState private var focused: Bool

    var body: some View {
        Group {
            switch field.kind {
            case "password":
                SecureField(prompt, text: $text).textContentType(.password)
            case "multiline":
                TextField(prompt, text: $text, axis: .vertical).lineLimit(3...8)
            default:
                TextField(prompt, text: $text)
                    .keyboardType(field.kind == "number" ? .numbersAndPunctuation : field.kind == "email" ? .emailAddress : .default)
                    .textInputAutocapitalization(field.kind == "email" ? .never : .sentences)
                    .autocorrectionDisabled()
            }
        }
        .textFieldStyle(.roundedBorder)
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

    private var prompt: String { field.placeholder.isEmpty ? field.label : field.placeholder }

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
        if let date = formatter.date(from: field.value) {
            DatePicker(field.label, selection: Binding(get: { date }, set: { model.commit(field.id, formatter.string(from: $0)) }),
                       displayedComponents: field.kind == "date" ? .date : .hourAndMinute)
        } else {
            HStack {
                Text(field.label)
                Spacer()
                Button("Imposta") { model.commit(field.id, formatter.string(from: Date())) }.buttonStyle(.bordered)
            }
        }
    }

    private var formatter: DateFormatter {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = field.kind == "date" ? "yyyy-MM-dd" : "HH:mm"
        return formatter
    }
}

private struct TableView: View {
    @EnvironmentObject private var model: AppModel
    let rows: [BlockRow]

    var body: some View {
        ScrollView(.horizontal, showsIndicators: true) {
            Grid(alignment: .trailing, horizontalSpacing: 14, verticalSpacing: 8) {
                ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                    GridRow {
                        ForEach(Array(row.cells.enumerated()), id: \.offset) { index, cell in
                            let text = Text(cell.s).font(row.head ? .caption.weight(.semibold) : .callout.monospacedDigit())
                                .gridColumnAlignment(index == 0 ? .leading : .trailing)
                            if let action = cell.action ?? (index == 0 ? row.action : nil) {
                                Button { model.tap(action) } label: { text }
                                    .accessibilityLabel(action.hint ?? cell.s)
                            } else {
                                text.foregroundStyle(row.head ? .secondary : .primary)
                            }
                        }
                    }
                    if row.head { Divider() }
                }
            }
            .padding(.vertical, 4)
        }
    }
}

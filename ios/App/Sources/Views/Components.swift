import SwiftUI
import UltimateCore

/// Un'azione del motore come tasto. Un tasto «spento» resta toccabile: spiega perché (come nella PWA).
struct ActionButton: View {
    enum Look { case standard, big, chip }

    @EnvironmentObject private var model: AppModel
    let item: ActionItem
    var look: Look = .standard
    @Environment(\.fieldHighContrast) private var highContrast

    var body: some View {
        if item.toggle == true {
            Toggle(isOn: Binding(get: { item.isOn }, set: { _ in model.tap(item) })) { labels }
        } else {
            Button(role: item.destructive == true ? .destructive : nil) {
                model.tap(item)
            } label: {
                HStack(spacing: 8) {
                    if let image = playerImage(item.image) {
                        Image(uiImage: image).resizable().scaledToFill().frame(width: 32, height: 32).clipShape(Circle())
                    }
                    labels
                }
                .frame(maxWidth: look == .chip ? nil : .infinity, minHeight: (look == .big ? 52 : 34) + (highContrast ? 8 : 0))
                .padding(.horizontal, look == .chip ? 6 : 2)
            }
            .buttonStyle(.bordered)
            // stessa forma per il tasto e per il fondo colorato, con ogni versione di iOS
            .buttonBorderShape(.roundedRectangle(radius: Self.corner))
            .tint(tint)
            .background {
                if filled { RoundedRectangle(cornerRadius: Self.corner, style: .continuous).fill(Color.accentColor.opacity(0.18)) }
            }
            .opacity(item.isOff ? 0.45 : 1)
            .accessibilityLabel(item.hint ?? item.label)
            .accessibilityAddTraits(item.isOn ? .isSelected : [])
            .accessibilityHint(item.isOff ? (item.why ?? "Non disponibile") : "")
        }
    }

    static let corner: CGFloat = 12
    private var filled: Bool { item.isOn || item.primary == true }
    private var tint: Color {
        if item.destructive == true { return Color.red }
        return filled ? Color.accentColor : Color.gray
    }

    private var labels: some View {
        VStack(alignment: look == .chip ? .center : .leading, spacing: 2) {
            Text(item.label)
                .font(look == .big ? .title3.weight(.semibold) : .body.weight(filled ? .semibold : .regular))
                .foregroundStyle(item.destructive == true ? Color.red : Color.primary)
                .multilineTextAlignment(.center)
                // una parola sola non si spezza a metà: semmai si rimpicciolisce un poco
                .lineLimit(item.label.contains(" ") ? nil : 1)
                .minimumScaleFactor(0.7)
            if let detail = item.detail {
                Text(detail).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.leading)
            }
        }
    }
}

/// Avvisi in alto, con «Annulla» quando il motore lo offre.
struct ToastView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.fieldReducedEffects) private var reducedEffects
    let toast: AppModel.Toast

    var body: some View {
        HStack(spacing: 12) {
            if toast.isError { Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.red) }
            Text(toast.message).font(.callout).fixedSize(horizontal: false, vertical: true)
            if toast.canUndo {
                Button("Annulla") { model.act("tundo") }.font(.callout.weight(.semibold))
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(reducedEffects ? AnyShapeStyle(Color(uiColor: .secondarySystemBackground)) : AnyShapeStyle(.regularMaterial),
                    in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .shadow(radius: 8, y: 3)
        .padding(.horizontal, 16)
    }
}

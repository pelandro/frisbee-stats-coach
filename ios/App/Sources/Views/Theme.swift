import SwiftUI
import UltimateCore

extension Color {
    /// Colore chiaro/scuro, come le variabili CSS della PWA.
    init(light: String, dark: String) {
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
    }

    /// I colori nominati nei disegni del motore («tx», «ch-pos»…) oppure «#rrggbb[aa]».
    static func drawing(_ name: String?) -> Color? {
        guard let name else { return nil }
        if name.hasPrefix("#") { return Color(uiColor: UIColor(hex: name)) }
        switch name {
        case "tx": return .primary
        case "mu": return .secondary
        case "sep": return Color(uiColor: .separator)
        case "card": return Color(uiColor: .secondarySystemGroupedBackground)
        case "ac": return .accentColor
        case "ch-pos": return Color(light: "#19855c", dark: "#2fb383")
        case "ch-neg": return Color(light: "#d63323", dark: "#ef6b5b")
        case "ch-hold": return Color(light: "#2b6cb0", dark: "#64a8ff")
        case "ch-break": return Color(light: "#c96f10", dark: "#e8912d")
        case "ch-neu": return Color(light: "#7c7c84", dark: "#8d8d93")
        case "dv-1": return Color(light: "#2e9e5b", dark: "#2e9e5b")
        case "dv-2": return Color(light: "#e8892b", dark: "#e8892b")
        case "dv-3": return Color(light: "#3b82f6", dark: "#3b82f6")
        case "dv-4": return Color(light: "#b34fd1", dark: "#b34fd1")
        case "grass": return Color(light: "#4b9a52", dark: "#2f6a36")
        case "grass-dim": return Color(light: "#365c3d", dark: "#223a27")
        case "sand": return Color(light: "#c9a766", dark: "#7d6838")
        case "court": return Color(light: "#3d78b5", dark: "#264e75")
        default: return .primary
        }
    }
}

extension UIColor {
    convenience init(hex: String) {
        let digits = hex.dropFirst()
        let value = UInt64(digits, radix: 16) ?? 0
        let hasAlpha = digits.count == 8
        let rgb = hasAlpha ? value >> 8 : value
        self.init(red: CGFloat((rgb >> 16) & 0xff) / 255, green: CGFloat((rgb >> 8) & 0xff) / 255,
                  blue: CGFloat(rgb & 0xff) / 255, alpha: hasAlpha ? CGFloat(value & 0xff) / 255 : 1)
    }
}

/// «Modalità campo» della PWA: contrasto alto ed effetti ridotti, scelti nell'app oltre a quelli di iOS.
private struct HighContrastKey: EnvironmentKey { static let defaultValue = false }
private struct ReducedEffectsKey: EnvironmentKey { static let defaultValue = false }
extension EnvironmentValues {
    var fieldHighContrast: Bool {
        get { self[HighContrastKey.self] }
        set { self[HighContrastKey.self] = newValue }
    }
    var fieldReducedEffects: Bool {
        get { self[ReducedEffectsKey.self] }
        set { self[ReducedEffectsKey.self] = newValue }
    }
}

struct FieldMode: ViewModifier {
    let textSize: Int
    let highContrast: Bool
    let reducedEffects: Bool

    func body(content: Content) -> some View {
        content
            .dynamicTypeSize(smallest...)
            // testi secondari quasi pieni quando serve più contrasto
            .foregroundStyle(Color.primary, Color.primary.opacity(highContrast ? 0.9 : 0.6), Color.primary.opacity(highContrast ? 0.75 : 0.3))
            .transaction { if reducedEffects { $0.animation = nil } }
            .environment(\.fieldHighContrast, highContrast)
            .environment(\.fieldReducedEffects, reducedEffects)
    }

    private var smallest: DynamicTypeSize {
        textSize == 2 ? .xxxLarge : textSize == 1 ? .xLarge : .xSmall
    }
}

/// Riquadro come le schede della PWA.
struct Card<Content: View>: View {
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.fieldHighContrast) private var fieldContrast
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 10) { content }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.primary.opacity(contrast == .increased || fieldContrast ? 0.6 : 0)))
    }
}

/// Immagine da un «data:image/…;base64,…» (le foto dei giocatori).
func playerImage(_ dataURL: String?) -> UIImage? {
    guard let dataURL, let comma = dataURL.firstIndex(of: ","),
          let data = Data(base64Encoded: String(dataURL[dataURL.index(after: comma)...])) else { return nil }
    return UIImage(data: data)
}

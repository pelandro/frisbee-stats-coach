import SwiftUI
import UIKit
import UltimateCore

/// I colori dell'app: gli stessi della PWA (`app/css/`), chiari e scuri, più una variante per il contrasto alto.
enum Palette {
    /// «Contrasto alto» scelto nell'app. Da iOS 17 passa anche per i tratti della finestra (vedi `AppModel.applyContrast`).
    static var forceContrast = false

    static let bg = color("#f2f3f6", "#0b0c10", high: ("#ffffff", "#000000"))
    static let card = color("#ffffff", "#16181e", high: ("#ffffff", "#0c0d10"))
    static let card2 = color("#f4f5f8", "#1e2128", high: ("#f1f1f3", "#1a1c22"))
    static let fill = color("#eceef2", "#262932", high: ("#e4e5ea", "#2a2d36"))
    static let tx = color("#0f1115", "#f3f4f7", high: ("#000000", "#ffffff"))
    static let mu = color("#5d6272", "#9a9fad", high: ("#24262d", "#e3e5ea"))
    static let sep = color("#0f11151a", "#ffffff1f", high: ("#000000a0", "#ffffffa0"))
    static let edge = color("#0f11150d", "#ffffff12", high: ("#000000", "#ffffff"))

    static let ac = color("#0a6244", "#34d17a", high: ("#064a33", "#5be39a"))
    static let acFill = color("#19855c", "#18864b", high: ("#0a6244", "#0f7a40"))
    static let lime = Color(uiColor: UIColor(hex: "#cdf24a"))
    static let limeInk = Color(uiColor: UIColor(hex: "#1c2500"))
    static let ink = color("#121318", "#262932", high: ("#000000", "#000000"))
    static let sel = color("#121318", "#f3f4f7", high: ("#000000", "#ffffff"))
    static let selInk = color("#ffffff", "#0b0c10")

    /// gli avversari avanti nel punteggio (sul tabellone scuro)
    static let coral = Color(uiColor: UIColor(hex: "#ff9d92"))

    static let turnover = Color(uiColor: UIColor(hex: "#ff8a1f"))
    static let turnoverInk = Color(uiColor: UIColor(hex: "#2a1300"))
    static let defence = color("#1f4fff", "#2f5bff")
    static let conceded = Color(uiColor: UIColor(hex: "#d63323"))

    static let winFill = color("#19855c", "#1f9a5f")
    static let win = color("#15805a", "#4cd295", high: ("#0b5a3d", "#7cf0b8"))
    static let lossFill = Color(uiColor: UIColor(hex: "#d63323"))
    static let loss = color("#c62a1f", "#ff7a6e", high: ("#9c1a10", "#ffa79f"))
    static let liveFill = Color(uiColor: UIColor(hex: "#2b6cb0"))
    static let live = color("#2563a8", "#7db4ff", high: ("#123f73", "#a9cdff"))
    static let to = color("#9f4e00", "#ffb340", high: ("#6e3500", "#ffcb7d"))
    static let df = color("#0a5fc2", "#64a8ff", high: ("#063f84", "#9cc8ff"))

    /// Pallini e sfumature delle mappe del campo.
    static func heat(_ kind: String?) -> Color {
        switch kind {
        case "arr", "dep": return Color(uiColor: UIColor(hex: "#ff7ab8"))
        case "goal", "win": return color("#1f9a5f", "#34d17a")
        case "lose": return color("#d63323", "#ff5a52")
        case "ass": return color("#4fb27f", "#9be8bd")
        case "to": return Color(uiColor: UIColor(hex: "#ff9500"))
        case "blk": return Color(uiColor: UIColor(hex: "#4da3ff"))
        case "hk", "eff": return color("#d9a900", "#ffd60a")
        case "pull": return Color(uiColor: UIColor(hex: "#8f8cff"))
        default: return color("#8a8f9c", "#f5f5f7")
        }
    }

    /// Le barre delle statistiche: gli stessi colori della PWA (`--sg-…`), distinguibili anche da chi confonde rosso e verde.
    static func bar(_ kind: String) -> Color {
        switch kind {
        case "g": return color("#0b7350", "#167a56")
        case "h": return color("#38aa7f", "#49a982")
        case "l": return color("#d63323", "#ef6b5b")
        case "w": return color("#d9801a", "#dc8526")
        case "n": return color("#a7abb3", "#5a5f6b")
        default: return color("#2b6cb0", "#5b96dd")
        }
    }

    static func hex(_ value: String?) -> Color? { value.map { Color(uiColor: UIColor(hex: $0)) } }

    static func color(_ light: String, _ dark: String, high: (String, String)? = nil) -> Color {
        let normal = (UIColor(hex: light), UIColor(hex: dark))
        let strong = high.map { (UIColor(hex: $0.0), UIColor(hex: $0.1)) } ?? normal
        return Color(uiColor: UIColor { traits in
            let pair = forceContrast || traits.accessibilityContrast == .high ? strong : normal
            return traits.userInterfaceStyle == .dark ? pair.1 : pair.0
        })
    }
}

/// Tre altezze per tutti i tasti, sempre a capsula: le azioni della partita e il tasto principale di una pagina,
/// i tasti normali, le scelte brevi. Solo le caselle con un disegno o più righe sono rettangoli.
enum Metric {
    static let main: CGFloat = 56
    static let regular: CGFloat = 46
    static let small: CGFloat = 40
    /// il raggio delle caselle (numeri, giocatori, strumenti)
    static let tile: CGFloat = 16
}

extension Color {
    /// I colori nominati nei disegni del motore («tx», «ch-pos»…) oppure «#rrggbb[aa]».
    static func drawing(_ name: String?) -> Color? {
        guard let name else { return nil }
        if name.hasPrefix("#") { return Color(uiColor: UIColor(hex: name)) }
        switch name {
        case "tx": return Palette.tx
        case "mu": return Palette.mu
        case "sep": return Palette.sep
        case "card": return Palette.card
        case "ac": return Palette.ac
        case "ch-pos": return Palette.color("#19855c", "#2fb383")
        case "ch-neg": return Palette.color("#d63323", "#ef6b5b")
        case "ch-hold": return Palette.color("#2b6cb0", "#64a8ff")
        case "ch-break": return Palette.color("#c96f10", "#e8912d")
        case "ch-neu": return Palette.color("#7c7c84", "#8d8d93")
        case "dv-1": return Palette.color("#2e9e5b", "#2e9e5b")
        case "dv-2": return Palette.color("#e8892b", "#e8892b")
        case "dv-3": return Palette.color("#3b82f6", "#3b82f6")
        case "dv-4": return Palette.color("#b34fd1", "#b34fd1")
        case "grass": return Palette.color("#4b9a52", "#2f6a36")
        case "grass-dim": return Palette.color("#365c3d", "#223a27")
        case "sand": return Palette.color("#c9a766", "#7d6838")
        case "court": return Palette.color("#3d78b5", "#264e75")
        default: return Palette.tx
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

// MARK: carattere

extension Font {
    enum JakartaWeight: String { case regular = "Regular", medium = "Medium", semibold = "SemiBold", bold = "Bold", heavy = "ExtraBold" }

    /// Il carattere della PWA. Cresce con «Dimensione testo» di iOS seguendo lo stile indicato.
    static func jakarta(_ size: CGFloat, _ weight: JakartaWeight = .regular, relativeTo style: TextStyle = .body) -> Font {
        .custom("PlusJakartaSans-" + weight.rawValue, size: size, relativeTo: style)
    }
}

enum Typography {
    /// Il carattere dell'app anche nei titoli delle barre di iOS.
    @MainActor static func applyToBars() {
        func font(_ name: String, _ size: CGFloat, _ style: UIFont.TextStyle) -> UIFont {
            let base = UIFont(name: name, size: size) ?? .systemFont(ofSize: size, weight: .bold)
            return UIFontMetrics(forTextStyle: style).scaledFont(for: base)
        }
        let bar = UINavigationBar.appearance()
        bar.largeTitleTextAttributes = [.font: font("PlusJakartaSans-Bold", 34, .largeTitle), .kern: -0.9]
        bar.titleTextAttributes = [.font: font("PlusJakartaSans-SemiBold", 17, .headline), .kern: -0.2]
    }
}

// MARK: «Modalità campo»

/// Contrasto alto ed effetti ridotti scelti nell'app, oltre a quelli di iOS.
private struct HighContrastKey: EnvironmentKey { static let defaultValue = false }
private struct ReducedEffectsKey: EnvironmentKey { static let defaultValue = false }
/// Quanto è annidata una superficie: 0 sulla pagina, 1 dentro un riquadro.
private struct DepthKey: EnvironmentKey { static let defaultValue = 0 }
private struct InSheetKey: EnvironmentKey { static let defaultValue = false }
private struct WideSheetKey: EnvironmentKey { static let defaultValue = false }
/// Il titolo che la pagina mostra da sé (iPad); nullo quando sta nella barra di iOS.
private struct PageTitleKey: EnvironmentKey { static let defaultValue: String? = nil }

extension EnvironmentValues {
    var fieldHighContrast: Bool {
        get { self[HighContrastKey.self] }
        set { self[HighContrastKey.self] = newValue }
    }
    var fieldReducedEffects: Bool {
        get { self[ReducedEffectsKey.self] }
        set { self[ReducedEffectsKey.self] = newValue }
    }
    var depth: Int {
        get { self[DepthKey.self] }
        set { self[DepthKey.self] = newValue }
    }
    var inSheet: Bool {
        get { self[InSheetKey.self] }
        set { self[InSheetKey.self] = newValue }
    }
    /// foglio largo (iPad): i nomi stanno su tre colonne
    var wideSheet: Bool {
        get { self[WideSheetKey.self] }
        set { self[WideSheetKey.self] = newValue }
    }
    var pageTitle: String? {
        get { self[PageTitleKey.self] }
        set { self[PageTitleKey.self] = newValue }
    }
}

struct FieldMode: ViewModifier {
    let textSize: Int
    let highContrast: Bool
    let reducedEffects: Bool

    func body(content: Content) -> some View {
        content
            .dynamicTypeSize(smallest...)
            .transaction { if reducedEffects { $0.animation = nil } }
            .environment(\.fieldHighContrast, highContrast)
            .environment(\.fieldReducedEffects, reducedEffects)
    }

    private var smallest: DynamicTypeSize {
        textSize == 2 ? .xxxLarge : textSize == 1 ? .xLarge : .xSmall
    }
}

// MARK: superfici

/// Fondo della pagina: il colore dell'app con due aloni in alto, come nella PWA.
struct PageBackground: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.fieldReducedEffects) private var reducedEffects
    @Environment(\.fieldHighContrast) private var highContrast

    var body: some View {
        Palette.bg.overlay(alignment: .top) {
            if !reducedEffects && !highContrast {
                let strength = scheme == .dark ? 1.0 : 0.75
                ZStack {
                    RadialGradient(colors: [Color(uiColor: UIColor(hex: "#19a56a")).opacity(0.20 * strength), .clear],
                                   center: UnitPoint(x: 0.05, y: 0), startRadius: 0, endRadius: 330)
                    RadialGradient(colors: [Color(uiColor: UIColor(hex: "#2f5bff")).opacity(0.17 * strength), .clear],
                                   center: UnitPoint(x: 1, y: 0), startRadius: 0, endRadius: 300)
                }
                .frame(height: 340)
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

/// Il colore che vela un riquadro: vinta, persa, da controllare, in corso.
enum CardTone {
    case plain, win, warn, loss, live
    init(_ name: String?) {
        switch name {
        case "win": self = .win
        case "warn": self = .warn
        case "loss": self = .loss
        case "live": self = .live
        default: self = .plain
        }
    }
    var color: Color? {
        switch self {
        case .plain: return nil
        case .win: return Color(uiColor: UIColor(hex: "#28b478"))
        case .warn: return Color(uiColor: UIColor(hex: "#ff9f0a"))
        case .loss: return Color(uiColor: UIColor(hex: "#ef5a4b"))
        case .live: return Color(uiColor: UIColor(hex: "#0a84ff"))
        }
    }
}

/// Riquadro come le schede della PWA; dentro un altro riquadro diventa una superficie più discreta.
struct Card<Content: View>: View {
    @Environment(\.depth) private var depth
    var tone: CardTone = .plain
    var padding: CGFloat = 18
    var spacing: CGFloat = 12
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: spacing) { content }
            .padding(depth == 0 ? padding : 14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .modifier(Surface(tone: tone, nested: depth > 0))
            .environment(\.depth, depth + 1)
    }
}

struct Surface: ViewModifier {
    @Environment(\.fieldHighContrast) private var highContrast
    var tone: CardTone = .plain
    var nested = false
    var radius: CGFloat? = nil

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius ?? (nested ? 16 : 24), style: .continuous)
        content
            .background {
                shape.fill(nested ? Palette.card2 : Palette.card)
                if let tint = tone.color {
                    shape.fill(RadialGradient(colors: [tint.opacity(0.17), tint.opacity(0.03)], center: .topLeading, startRadius: 0, endRadius: 320))
                }
            }
            .overlay(shape.strokeBorder(tone.color?.opacity(highContrast ? 0.9 : 0.24) ?? Palette.edge, lineWidth: highContrast ? 1.5 : 0.75))
    }
}

/// Il vetro di iOS 26 per ciò che galleggia sopra il contenuto; prima di iOS 26 il materiale di sistema,
/// e con «effetti ridotti» una superficie piena.
struct FloatingGlass<S: InsettableShape>: ViewModifier {
    @Environment(\.fieldReducedEffects) private var reducedEffects
    @Environment(\.fieldHighContrast) private var highContrast
    let shape: S
    var tint: Color? = nil
    var interactive = false

    func body(content: Content) -> some View {
        if reducedEffects || highContrast {
            content.background(tint ?? Palette.card, in: shape).overlay(shape.strokeBorder(Palette.sep, lineWidth: 1))
        } else if #available(iOS 26.0, *) {
            content.glassEffect(Glass.regular.tint(tint).interactive(interactive), in: shape)
        } else {
            content
                .background(tint.map { AnyShapeStyle($0) } ?? AnyShapeStyle(.regularMaterial), in: shape)
                .overlay(shape.strokeBorder(Color.white.opacity(0.14), lineWidth: 0.75))
                .shadow(color: .black.opacity(0.18), radius: 14, y: 6)
        }
    }
}

extension View {
    func floatingGlass<S: InsettableShape>(_ shape: S, tint: Color? = nil, interactive: Bool = false) -> some View {
        modifier(FloatingGlass(shape: shape, tint: tint, interactive: interactive))
    }

    /// Un elemento fisso in alto o in basso: il contenuto gli scorre sotto (da iOS 26 con la sfumatura di sistema).
    @ViewBuilder func pinned<Bar: View>(_ edge: VerticalEdge, @ViewBuilder bar: () -> Bar) -> some View {
        if #available(iOS 26.0, *) {
            safeAreaBar(edge: edge, spacing: 0, content: bar)
        } else {
            safeAreaInset(edge: edge, spacing: 0, content: bar)
        }
    }
}

/// Immagine da un «data:image/…;base64,…» (le foto dei giocatori).
func playerImage(_ dataURL: String?) -> UIImage? {
    guard let dataURL else { return nil }
    if let cached = PhotoCache.shared.object(forKey: dataURL as NSString) { return cached }
    guard let comma = dataURL.firstIndex(of: ","),
          let data = Data(base64Encoded: String(dataURL[dataURL.index(after: comma)...])), let image = UIImage(data: data) else { return nil }
    PhotoCache.shared.setObject(image, forKey: dataURL as NSString)
    return image
}

private enum PhotoCache { static let shared = NSCache<NSString, UIImage>() }

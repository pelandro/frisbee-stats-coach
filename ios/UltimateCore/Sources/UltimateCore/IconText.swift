import Foundation

/// Le scritte della PWA usano emoji come icone (🎯, ↻, 🛡…): qui diventano pezzi di testo e simboli di iOS.
/// ⭐ e 💀 restano emoji, come nella PWA.
public enum IconText {
    public enum Piece: Equatable {
        case text(String)
        case symbol(String)
    }

    /// Dal nome dell'icona della PWA al simbolo di iOS (tutti disponibili da iOS 16).
    public static let symbols: [String: String] = [
        "target": "target", "turn": "arrow.clockwise", "shield": "shield.fill", "run": "arrow.right", "med": "cross.case.fill",
        "xc": "xmark.circle.fill", "disc": "opticaldisc.fill", "undo": "arrow.uturn.backward", "pen": "pencil", "save": "square.and.arrow.down",
        "down": "arrow.down.to.line", "up": "arrow.up.to.line", "eye": "eye", "copy": "doc.on.doc", "chart": "chart.bar.fill",
        "trend": "chart.line.uptrend.xyaxis", "leaf": "leaf.fill", "sun": "sun.max.fill", "pause": "pause.fill", "sync": "arrow.triangle.2.circlepath",
        "hash": "number", "x": "xmark", "check": "checkmark", "info": "info.circle", "people": "person.2.fill", "cloud": "icloud.fill",
        "bolt": "bolt.fill", "spark": "sparkles", "timer": "stopwatch", "zone": "square.grid.2x2", "hist": "clock.arrow.circlepath",
        "warn": "exclamationmark.triangle.fill", "dots": "ellipsis", "trash": "trash", "open": "arrow.up.forward.square", "unlink": "minus.circle",
        "sliders": "slider.horizontal.3", "camera": "camera.fill", "pin": "mappin.and.ellipse", "wind": "wind", "person": "person.fill",
        "map": "map.fill", "flame": "flame.fill", "globe": "globe", "trophy": "trophy.fill", "plus": "plus", "play": "play.fill",
        "first": "backward.end.fill", "back": "backward.fill", "next": "forward.fill", "last": "forward.end.fill", "swap": "arrow.left.arrow.right",
        "rotate": "rotate.right", "move": "arrow.up.and.down.and.arrow.left.and.right", "aim": "scope", "left": "arrow.left", "right": "arrow.right",
        "arrowup": "arrow.up", "arrowdown": "arrow.down", "scale": "scalemass.fill", "beach": "beach.umbrella.fill", "court": "building.columns.fill", "photo": "photo.fill"
    ]

    private static let emoji: [Character: String] = [
        "⚙": "sliders", "☀": "sun", "🏟": "court", "🎯": "target", "↻": "turn", "🛡": "shield", "🏃": "run", "🩹": "med", "✖": "xc", "🥏": "disc",
        "↩": "undo", "✏": "pen", "✎": "pen", "💾": "save", "⬇": "down", "⬆": "up", "👁": "eye", "📋": "copy", "📊": "chart", "📈": "trend",
        "🌱": "leaf", "🏖": "beach", "⏸": "pause", "🔄": "sync", "🔢": "hash", "✕": "x", "✓": "check", "ⓘ": "info", "👥": "people", "☁": "cloud",
        "⚠": "warn", "⚡": "bolt", "✨": "spark", "⏱": "timer", "🔷": "zone", "🕘": "hist", "📍": "pin", "💨": "wind", "👤": "person",
        "🌐": "globe", "🗺": "map", "🔥": "flame", "＋": "plus", "▶": "play", "⏵": "play", "⏮": "first", "◀": "back", "⏭": "last",
        "⇄": "swap", "⟳": "rotate", "✥": "move", "⌖": "aim", "⬅": "left", "➡": "right", "⚖": "scale", "🖼": "photo", "⏳": "timer"
    ]

    private static func icon(_ character: Character) -> String? {
        // un'emoji può portarsi dietro il selettore di variante (U+FE0E o U+FE0F): conta solo il primo segno
        guard let first = character.unicodeScalars.first else { return nil }
        guard character.unicodeScalars.dropFirst().allSatisfy({ $0.value == 0xFE0E || $0.value == 0xFE0F }) else { return nil }
        return emoji[Character(first)]
    }

    /// «🎯 Goal» → simbolo + testo. Lo spazio dopo il simbolo si toglie: la distanza la dà l'interfaccia.
    public static func pieces(_ string: String) -> [Piece] {
        var out: [Piece] = [], text = "", skipSpace = false
        for character in string {
            if let name = icon(character), let symbol = symbols[name] {
                if !text.isEmpty { out.append(.text(text)); text = "" }
                out.append(.symbol(symbol))
                skipSpace = true
            } else if skipSpace, character == " " || character == "\u{FE0F}" || character == "\u{FE0E}" {
                continue
            } else {
                skipSpace = false
                text.append(character)
            }
        }
        if !text.isEmpty { out.append(.text(text)) }
        return out
    }

    /// Icona all'inizio di un'etichetta, separata dal testo: «⏸ Timeout noi» → («pause.fill», «Timeout noi»).
    public static func split(_ label: String) -> (symbol: String?, text: String) {
        let parts = pieces(label)
        guard case .symbol(let symbol)? = parts.first else { return (nil, label) }
        return (symbol, plain(Array(parts.dropFirst())))
    }

    /// Il testo da leggere ad alta voce, senza le icone.
    public static func spoken(_ string: String) -> String {
        plain(pieces(string)).trimmingCharacters(in: .whitespaces)
    }

    private static func plain(_ parts: [Piece]) -> String {
        parts.map { if case .text(let text) = $0 { return text } else { return "" } }.joined()
    }
}

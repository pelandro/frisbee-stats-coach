#if DEBUG
import SwiftUI
import UIKit
import UltimateCore

/// Solo nelle prove: invece di avviare il motore mostra gli stati preparati da `ios/engine/test/stati.mjs` (dati inventati),
/// uno alla volta, a comando. Serve allo script `ios/foto.sh`, che fotografa ogni schermata nel simulatore.
/// Il comando sta in un file: «numero nome pagina tema»; quando la schermata è pronta l'app scrive il numero in «fatto.txt»
/// con quante pagine servono per vederla tutta.
@MainActor
final class Gallery {
    private let folder: URL
    private var done = ""

    init?() {
        guard let path = ProcessInfo.processInfo.environment["UI_STATI"] else { return nil }
        folder = URL(fileURLWithPath: path, isDirectory: true)
    }

    func run(_ show: @escaping (ViewSnapshot) -> Void) {
        UIView.setAnimationsEnabled(false)
        Task { @MainActor in
            while true {
                try? await Task.sleep(nanoseconds: 60_000_000)
                guard let line = try? String(contentsOf: folder.appendingPathComponent("comando.txt"), encoding: .utf8) else { continue }
                let parts = line.split(whereSeparator: \.isWhitespace).map(String.init)
                guard parts.count == 4, parts[0] != done else { continue }
                done = parts[0]
                await perform(name: parts[1], page: Int(parts[2]) ?? 0, dark: parts[3] == "scuro", show)
            }
        }
    }

    private func perform(name: String, page: Int, dark: Bool, _ show: (ViewSnapshot) -> Void) async {
        window?.overrideUserInterfaceStyle = dark ? .dark : .light
        var pages = 0
        if page == 0 {
            do {
                let data = try Data(contentsOf: folder.appendingPathComponent(name + ".json"))
                show(try JSONDecoder().decode(ViewSnapshot.self, from: data))
            } catch { pages = -1 }
            try? await Task.sleep(nanoseconds: 650_000_000)
            scroll?.setContentOffset(CGPoint(x: 0, y: -(scroll?.adjustedContentInset.top ?? 0)), animated: false)
        }
        if pages == 0, let scroll {
            let visible = scroll.bounds.height - scroll.adjustedContentInset.top - scroll.adjustedContentInset.bottom
            let step = max(200, visible - 40)
            let longest = max(0, scroll.contentSize.height - visible)
            pages = 1 + Int((longest / step).rounded(.up))
            if page > 0 {
                scroll.setContentOffset(CGPoint(x: 0, y: min(longest, step * CGFloat(page)) - scroll.adjustedContentInset.top), animated: false)
                try? await Task.sleep(nanoseconds: 250_000_000)
            }
        }
        try? "\(done) \(max(1, pages))\n".write(to: folder.appendingPathComponent("fatto.txt"), atomically: true, encoding: .utf8)
    }

    private var window: UIWindow? {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first }.first
    }

    /// Lo scorrimento principale di ciò che si vede (del foglio, se c'è).
    private var scroll: UIScrollView? {
        var controller = window?.rootViewController
        while let presented = controller?.presentedViewController, !presented.isBeingDismissed { controller = presented }
        guard let root = controller?.view else { return nil }
        var best: UIScrollView?, queue = [root]
        while !queue.isEmpty {
            let view = queue.removeFirst()
            if let found = view as? UIScrollView, !found.isHidden, found.bounds.height > (best?.bounds.height ?? 120), found.window != nil { best = found }
            queue += view.subviews
        }
        return best
    }
}
#endif

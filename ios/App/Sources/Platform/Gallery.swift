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
    private var root = AnyView(EmptyView())

    init?() {
        guard let path = ProcessInfo.processInfo.environment["UI_STATI"] else { return nil }
        folder = URL(fileURLWithPath: path, isDirectory: true)
    }

    func run(_ show: @escaping (ViewSnapshot) -> Void, root: AnyView) {
        self.root = root
        // l'immagine per la chat, disegnata da SwiftUI con i dati del motore
        if let data = try? Data(contentsOf: folder.appendingPathComponent("immagine.dati")), let png = StaffCardView.png(from: data) {
            try? png.write(to: folder.appendingPathComponent("immagine.png"))
        }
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
        if page == 0, pages == 0, name.hasPrefix("meta-") || name.hasPrefix("linea-"), UIDevice.current.userInterfaceIdiom == .pad { await landscape(name, dark: dark) }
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

    /// `simctl` non sa girare l'iPad: la stessa schermata si disegna in un riquadro largo quanto un iPad in orizzontale.
    private func landscape(_ name: String, dark: Bool) async {
        guard let window else { return }
        let host = UIHostingController(rootView: root)
        host.overrideUserInterfaceStyle = dark ? .dark : .light
        host.view.frame = CGRect(x: 0, y: 0, width: 1194, height: 834)
        window.addSubview(host.view)
        host.view.layoutIfNeeded()
        try? await Task.sleep(nanoseconds: 700_000_000)
        let png = UIGraphicsImageRenderer(bounds: host.view.bounds).pngData { _ in host.view.drawHierarchy(in: host.view.bounds, afterScreenUpdates: true) }
        host.view.removeFromSuperview()
        try? png.write(to: folder.appendingPathComponent("lato-\(dark ? "scuro" : "chiaro")-\(name).png"))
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

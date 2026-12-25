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

    func run(_ show: @escaping (String, ViewSnapshot) -> Void, root: AnyView) {
        self.root = root
        // l'immagine per la chat, disegnata da SwiftUI con i dati del motore
        if let data = try? Data(contentsOf: folder.appendingPathComponent("immagine.dati")), let png = StaffCardView.png(from: data) {
            try? png.write(to: folder.appendingPathComponent("immagine.png"))
        }
        let boards = ImageRenderer(content: BoardSamples())
        boards.scale = 2
        try? boards.uiImage?.pngData()?.write(to: folder.appendingPathComponent("blocco-schermo.png"))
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

    private func perform(name: String, page: Int, dark: Bool, _ show: (String, ViewSnapshot) -> Void) async {
        window?.overrideUserInterfaceStyle = dark ? .dark : .light
        var pages = 0
        if page == 0 {
            do {
                let data = try Data(contentsOf: folder.appendingPathComponent(name + ".json"))
                show(name, try JSONDecoder().decode(ViewSnapshot.self, from: data))
            } catch { pages = -1 }
            try? await Task.sleep(nanoseconds: 650_000_000)
            scroll?.setContentOffset(CGPoint(x: 0, y: -(scroll?.adjustedContentInset.top ?? 0)), animated: false)
        }
        if page == 0, pages == 0, name.hasPrefix("meta-") || name.hasPrefix("linea-"), UIDevice.current.userInterfaceIdiom == .pad { await landscape(name, dark: dark) }
        // l'iPhone si gira davvero: ogni schermata, una volta (con il tema scuro)
        if page == 0, pages == 0, dark, UIDevice.current.userInterfaceIdiom == .phone { await turn(name) }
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

    private func turn(_ name: String) async {
        guard let window, let scene = window.windowScene else { return }
        func rotate(_ mask: UIInterfaceOrientationMask, wide: Bool) async {
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
            for _ in 0..<25 where (window.bounds.width > window.bounds.height) != wide { try? await Task.sleep(nanoseconds: 100_000_000) }
            try? await Task.sleep(nanoseconds: 450_000_000)
        }
        await rotate(.landscapeRight, wide: true)
        if window.bounds.width > window.bounds.height {
            let png = UIGraphicsImageRenderer(bounds: window.bounds).pngData { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
            try? png.write(to: folder.appendingPathComponent("lato-scuro-\(name).png"))
        }
        await rotate(.portrait, wide: false)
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

/// Il blocco schermo e la Dynamic Island in quattro momenti della partita (dati inventati), come li disegna il widget.
private struct BoardSamples: View {
    private static func sample(_ us: Int, _ them: Int, _ status: String, _ possession: String, _ side: String, attack: Bool?, last: String?, timeout: Bool = false) -> LiveScore {
        LiveScore(name: "vs Tramonto · Semifinale", us: us, them: them, status: status, possession: possession, side: side, attack: attack, cap: 15,
                  startedAt: Date().addingTimeInterval(-2538), timeoutEnd: timeout ? Date().addingTimeInterval(62) : nil, last: last)
    }
    private let samples = [
        sample(8, 6, "Meta 15 · Attacco", "Disco nostro", "us", attack: true, last: "Goal #5, assist #12"),
        sample(8, 9, "Meta 18 · Difesa", "Disco avversario", "them", attack: false, last: "Meta subita"),
        sample(13, 12, "Meta 26", "Scegli la linea", "line", attack: nil, last: "Goal #21, assist #7", timeout: true),
        sample(0, 0, "Meta 1 · Attacco", "Pull", "pull", attack: true, last: nil)
    ]

    var body: some View {
        VStack(spacing: 16) {
            ForEach(Array(samples.enumerated()), id: \.offset) { _, score in
                LockScreenBoard(score: score).frame(width: 370).clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous))
                HStack(spacing: 0) {
                    IslandSide(score: score, ours: true).frame(width: 62)
                    Color.black.frame(width: 126)
                    IslandSide(score: score, ours: false).frame(width: 62)
                }
                .frame(height: 37).background(Color.black, in: Capsule())
                VStack(spacing: 0) {
                    HStack {
                        BoardTeam(score: score, ours: true, size: 34)
                        Spacer()
                        VStack(spacing: 3) { BoardStatus(score: score, size: 13); if let start = score.startedAt { BoardClock(start: start, size: 13) } }
                        Spacer()
                        BoardTeam(score: score, ours: false, size: 34)
                    }
                    IslandBottom(score: score)
                }
                .padding(20).frame(width: 370).background(Color.black, in: RoundedRectangle(cornerRadius: 42, style: .continuous))
            }
        }
        .foregroundColor(.white)
        .padding(20)
        .background(Color(white: 0.45))
    }
}
#endif

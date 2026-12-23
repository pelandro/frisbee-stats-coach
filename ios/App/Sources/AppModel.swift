import SwiftUI
import UIKit
import Network
import UltimateCore

/// Lo stato dell'interfaccia: la vista pubblicata dal motore più ciò che è solo dello schermo (avviso, errori di avvio).
/// Nessuna regola di gioco qui: ogni tocco diventa un'azione del motore.
@MainActor
final class AppModel: ObservableObject, PlatformServices {
    struct Toast: Identifiable, Equatable {
        let id = UUID()
        let message: String
        let canUndo: Bool
        let isError: Bool
    }

    @Published private(set) var view: ViewSnapshot? = nil
    @Published private(set) var toast: Toast? = nil
    @Published private(set) var startError: String? = nil
    /// Cresce a ogni tocco: i campi di testo si riallineano a ciò che il motore conserva.
    @Published private(set) var revision = 0

    private var controller: AppController?
    private let network = NetworkClient()
    private let location = LocationProvider()
    private let haptics = Haptics()
    private let presenter = SystemPresenter()
    private let monitor = NWPathMonitor()
    private var toastTask: Task<Void, Never>?
    /// Testo scritto e non ancora confermato: come nel browser, un tocco altrove lo conferma prima di agire.
    private var draft: (id: String, value: String)?

    init() {
        start()
    }

    func start() {
        do {
            let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            let folder = support.appendingPathComponent("data", isDirectory: true)
            // il Portachiavi sopravvive alla disinstallazione: un'installazione nuova non eredita la sessione di quella vecchia
            let secrets = KeychainStore()
            if !FileManager.default.fileExists(atPath: folder.path) { secrets.removeAll() }
            let store = SplitStore(main: try FileStore(directory: folder), secrets: secrets)
            let info = Bundle.main.infoDictionary
            let configuration = Engine.Configuration(
                useAppSync: true,
                reduceMotion: UIAccessibility.isReduceMotionEnabled,
                version: info?["CFBundleShortVersionString"] as? String,
                build: info?["CFBundleVersion"] as? String)
            let host = try Engine(store: MemoryStore(), configuration: configuration).syncHost()
            let controller = try AppController(platform: self, allowedHosts: host.isEmpty ? [] : [host]) {
                try Engine(store: store, configuration: configuration)
            }
            controller.onSnapshot = { [weak self] snapshot in self?.apply(snapshot) }
            self.controller = controller
            controller.start()
            monitor.pathUpdateHandler = { [weak self] path in
                let online = path.status == .satisfied
                Task { @MainActor in self?.controller?.perform { try $0.setOnline(online) } }
            }
            monitor.start(queue: DispatchQueue(label: "rete"))
            startError = nil
        } catch {
            startError = String(describing: error)
        }
    }

    private func apply(_ snapshot: ViewSnapshot) {
        view = snapshot
        UIApplication.shared.isIdleTimerDisabled = snapshot.keepAwake ?? false
    }

    // MARK: comandi dell'interfaccia

    func tap(_ item: ActionItem) {
        commitDraft()
        controller?.tap(item)
        revision += 1
    }

    func act(_ action: String, _ value: String? = nil) {
        commitDraft()
        controller?.act(action, value)
        revision += 1
    }

    /// Tocco sul campo: coordinate come frazioni 0…1, le stesse che la PWA ricava dal tocco sull'immagine.
    func tapField(_ action: String, x: Double, y: Double) {
        commitDraft()
        controller?.perform { try $0.act(action, x: x, y: y) }
        revision += 1
    }

    func input(_ id: String, _ value: String, secure: Bool) {
        if !secure { draft = (id, value) }
        controller?.perform { try $0.input(id, value, secure: secure) }
    }

    func commit(_ id: String, _ value: String) {
        if draft?.id == id { draft = nil }
        controller?.perform { try $0.change(id, value) }
    }

    private func commitDraft() {
        if let pending = draft { commit(pending.id, pending.value) }
    }

    func scenePhaseChanged(_ phase: ScenePhase) {
        switch phase {
        case .active: controller?.perform { try $0.setVisible(true); try $0.tick() }
        case .background:
            commitDraft()
            controller?.perform { try $0.setVisible(false); try $0.flush() }
        default: break
        }
    }

    // MARK: PlatformServices

    func showToast(_ message: String, canUndo: Bool, isError: Bool) {
        let shown = Toast(message: message, canUndo: canUndo, isError: isError)
        toast = shown
        UIAccessibility.post(notification: .announcement, argument: message)
        toastTask?.cancel()
        // stesse durate della PWA: con «Annulla» o errore 5 s, altrimenti 3,6 s
        let seconds = canUndo || isError ? 5.0 : 3.6
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            if !Task.isCancelled, self?.toast == shown { self?.toast = nil }
        }
    }

    func hideToast() { toast = nil }
    func haptic(_ kind: String?) { haptics.play(kind) }

    func share(_ files: [EngineEvent.SharedFile], completion: @escaping @MainActor (Bool) -> Void) {
        presenter.share(files, completion: completion)
    }

    func copy(_ text: String) { UIPasteboard.general.string = text }

    func fetch(_ request: HTTPRequest, completion: @escaping @MainActor (HTTPResponse?) -> Void) {
        network.send(request, completion: completion)
    }

    func locate(completion: @escaping @MainActor (Double?, Double?) -> Void) { location.request(completion) }

    func pickFiles(completion: @escaping @MainActor ([(name: String, mime: String, data: Data)]) -> Void) {
        presenter.pickFiles { [weak self] files, skipped in
            if skipped { self?.showToast("Un file è troppo grande o non si riesce a leggere", canUndo: false, isError: true) }
            completion(files)
        }
    }

    func pickPhoto(completion: @escaping @MainActor (String?) -> Void) { presenter.pickPhoto(completion: completion) }

    func schedule(after seconds: Double, _ work: @escaping @MainActor () -> Void) -> () -> Void {
        let task = Task { @MainActor in
            try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            if !Task.isCancelled { work() }
        }
        return { task.cancel() }
    }

    func log(_ message: String) {
        #if DEBUG
        print("[motore] \(message)")
        #endif
    }
}

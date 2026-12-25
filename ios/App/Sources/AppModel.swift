import SwiftUI
import UIKit
import Network
import CloudKit
import UltimateCore

/// Lo stato dell'interfaccia: la vista pubblicata dal motore più ciò che è solo dello schermo (avviso, errori di avvio).
/// Nessuna regola di gioco qui: ogni tocco diventa un'azione del motore.
@MainActor
final class AppModel: ObservableObject, PlatformServices {
    struct Toast: Identifiable, Equatable {
        let id = UUID()
        let message: String
        /// Il tasto dell'avviso, se c'è: «Annulla», «Ripristina», «Correggi».
        let button: String?
        let isError: Bool
    }

    @Published private(set) var view: ViewSnapshot? = nil
    @Published private(set) var toast: Toast? = nil
    @Published private(set) var startError: String? = nil
    /// Cresce a ogni tocco: i campi di testo si riallineano a ciò che il motore conserva.
    @Published private(set) var revision = 0
    /// Stato di iCloud, mostrato nelle impostazioni.
    @Published private(set) var cloudState: CloudAccount.State = .unknown

    let lock = AppLock()
    let reminders = Reminders()

    private var controller: AppController?
    private let network = NetworkClient()
    private let location = LocationProvider()
    private let haptics = Haptics()
    private let presenter = SystemPresenter()
    private let liveActivity = LiveActivityController()
    /// Si crea al primo uso, e solo se c'è un account iCloud. Cambiando account si butta: il deposito
    /// tiene in memoria l'elenco dei documenti di quello di prima.
    private var cloudGateway: CloudGateway?
    private var warnedCloudFull = false
    /// La configurazione del motore: cambia se cambia l'account iCloud.
    private final class Settings { var configuration = Engine.Configuration() }
    private let settings = Settings()
    private var online = true
    private static let cloudUserKey = "cloudUser"
    private let monitor = NWPathMonitor()
    private var toastTask: Task<Void, Never>?
    /// Testo scritto e non ancora confermato: come nel browser, un tocco altrove lo conferma prima di agire.
    private var draft: (id: String, value: String)?

    init() {
        Typography.applyToBars()
        #if DEBUG
        if let gallery = Gallery() {
            gallery.run({ [weak self] name, snapshot in
                self?.cloudState = name.contains("icloud") ? .ready("foto") : .signedOut
                self?.apply(snapshot)
            }, root: AnyView(RootView().environmentObject(self)))
            return
        }
        #endif
        start()
        NotificationCenter.default.addObserver(forName: ShortcutRequest.posted, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.serveShortcut() }
        }
        NotificationCenter.default.addObserver(forName: .CKAccountChanged, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.refreshCloud() }
        }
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
            // l'account iCloud dell'ultima volta: così la sincronizzazione parte subito, anche senza rete
            let cloudUser = CloudAccount.included ? UserDefaults.standard.string(forKey: Self.cloudUserKey) : nil
            settings.configuration = Engine.Configuration(
                cloudUser: cloudUser,
                reduceMotion: UIAccessibility.isReduceMotionEnabled,
                version: info?["CFBundleShortVersionString"] as? String,
                build: info?["CFBundleVersion"] as? String)
            if !CloudAccount.included { cloudState = .notIncluded }
            else if let cloudUser { cloudState = .ready(cloudUser) }
            else { cloudState = .unknown }
            let settings = self.settings
            let controller = try AppController(platform: self, allowedHosts: [CloudGateway.host], guardsTaps: true) {
                try Engine(store: store, configuration: settings.configuration)
            }
            controller.onSnapshot = { [weak self] snapshot in self?.apply(snapshot) }
            self.controller = controller
            controller.start()
            monitor.pathUpdateHandler = { [weak self] path in
                let online = path.status == .satisfied
                Task { @MainActor in
                    guard let self else { return }
                    self.online = online
                    self.controller?.perform { try $0.setOnline(online) }
                    // aperta senza rete non si sapeva con quale account iCloud: appena torna si ricontrolla, senza dover riaprire l'app
                    if online, case .unknown = self.cloudState { self.refreshCloud() }
                }
            }
            monitor.start(queue: DispatchQueue(label: "rete"))
            startError = nil
            refreshCloud()
        } catch {
            startError = String(describing: error)
        }
    }

    private func apply(_ snapshot: ViewSnapshot) {
        applyContrast(snapshot.highContrast ?? false)
        view = snapshot
        UIApplication.shared.isIdleTimerDisabled = snapshot.keepAwake ?? false
        liveActivity.update(snapshot.activity)
    }

    /// «Contrasto alto» dell'app: da iOS 17 la finestra lo dichiara come farebbe iOS, così cambia anche tutto ciò che è di sistema.
    private func applyContrast(_ on: Bool) {
        Palette.forceContrast = on
        guard #available(iOS 17.0, *) else { return }
        for scene in UIApplication.shared.connectedScenes {
            for window in (scene as? UIWindowScene)?.windows ?? [] {
                if on { window.traitOverrides.accessibilityContrast = .high }
                else if window.traitOverrides.contains(UITraitAccessibilityContrast.self) { window.traitOverrides.remove(UITraitAccessibilityContrast.self) }
            }
        }
    }

    // MARK: iCloud

    /// Controlla l'account iCloud; se è cambiato riavvia il motore sugli stessi dati (con o senza sincronizzazione).
    func refreshCloud() {
        Task {
            let state = await CloudAccount.state()
            cloudState = state
            let user: String?
            switch state {
            case .ready(let id): user = id
            case .signedOut, .notIncluded: user = nil
            case .unknown: return
            }
            UserDefaults.standard.set(user, forKey: Self.cloudUserKey)
            guard user != settings.configuration.cloudUser else { return }
            commitDraft()
            settings.configuration.cloudUser = user
            cloudGateway = nil
            warnedCloudFull = false
            controller?.restart()
            let online = self.online
            controller?.perform { try $0.setOnline(online) }
        }
    }

    private func cloud() -> CloudGateway {
        if let cloudGateway { return cloudGateway }
        let gateway = CloudGateway(store: CloudKitStore())
        gateway.onFull = { [weak self] in
            Task { @MainActor in self?.warnCloudFull() }
        }
        cloudGateway = gateway
        return gateway
    }

    private func warnCloudFull() {
        guard !warnedCloudFull else { return }
        warnedCloudFull = true
        showToast("Spazio iCloud esaurito: i dati restano su questo dispositivo", button: nil, isError: true)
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
        controller?.act(action, x: x, y: y)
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

    /// «Apri la partita in corso» e «Nuova partita» da Siri, Spotlight o tasto Azione. Decide il motore, con le stesse azioni dei tasti dell'app.
    private func serveShortcut() {
        guard let controller, view != nil, let request = ShortcutRequest.pending else { return }
        ShortcutRequest.pending = nil
        commitDraft()
        controller.perform { try $0.shortcut(request.rawValue) }
        revision += 1
    }

    func scenePhaseChanged(_ phase: ScenePhase) {
        lock.scenePhaseChanged(phase)
        switch phase {
        case .active:
            // avvio fallito perché i dati non erano ancora leggibili (per esempio prima dello sblocco): si riprova da soli
            if startError != nil { start() }
            reminders.cancel()
            controller?.perform { try $0.setVisible(true); try $0.tick() }
            liveActivity.update(view?.activity, force: true)
            refreshCloud()
            serveShortcut()
        case .background:
            commitDraft()
            controller?.perform { try $0.setVisible(false); try $0.flush() }
            reminders.appBackgrounded(game: view?.activity)
        default: break
        }
    }

    // MARK: PlatformServices

    func showToast(_ message: String, button: String?, isError: Bool) {
        let shown = Toast(message: message, button: button, isError: isError)
        toast = shown
        UIAccessibility.post(notification: .announcement, argument: message)
        toastTask?.cancel()
        // stesse durate della PWA: con un tasto o errore 5 s, altrimenti 3,6 s
        let seconds = button != nil || isError ? 5.0 : 3.6
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
            if !Task.isCancelled, self?.toast == shown { self?.toast = nil }
        }
    }

    func hideToast() { toast = nil }
    func haptic(_ kind: String?) { haptics.play(kind) }

    func share(_ files: [EngineEvent.SharedFile], completion: @escaping @MainActor (Bool) -> Void) {
        // l'immagine per la chat arriva come dati: la disegna SwiftUI, poi è un file come gli altri
        var ready: [EngineEvent.SharedFile] = []
        for file in files {
            guard file.mime == StaffCard.mime else { ready.append(file); continue }
            guard let png = StaffCardView.png(from: file.data) else { showToast("Immagine non riuscita", button: nil, isError: true); completion(false); return }
            ready.append(EngineEvent.SharedFile(name: file.name, mime: "image/png", b64: png.base64EncodedString()))
        }
        presenter.share(ready, completion: completion)
    }

    func copy(_ text: String) { UIPasteboard.general.string = text }

    func fetch(_ request: HTTPRequest, completion: @escaping @MainActor (HTTPResponse?) -> Void) {
        guard request.url.host == CloudGateway.host else { network.send(request, completion: completion); return }
        guard settings.configuration.cloudUser != nil else { completion(nil); return }
        let gateway = cloud()
        Task { @MainActor in completion(await gateway.handle(request)) }
    }

    func locate(completion: @escaping @MainActor (Double?, Double?) -> Void) { location.request(completion) }

    func pickFiles(completion: @escaping @MainActor ([(name: String, mime: String, data: Data)]) -> Void) {
        presenter.pickFiles { [weak self] files, skipped in
            if skipped { self?.showToast("Un file è troppo grande o non si riesce a leggere", button: nil, isError: true) }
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

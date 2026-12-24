import Foundation

public struct HTTPRequest: Equatable {
    public let url: URL
    public let method: String
    public let headers: [String: String]
    public let body: Data?
}
public struct HTTPResponse: Equatable {
    public let status: Int
    public let body: String
    public init(status: Int, body: String) { self.status = status; self.body = body }
}

/// Ciò che solo il sistema operativo sa fare. L'app iOS lo implementa con le API Apple, i test con un finto.
/// Tutte le chiamate e tutte le risposte avvengono sul thread principale.
@MainActor
public protocol PlatformServices: AnyObject {
    func showToast(_ message: String, button: String?, isError: Bool)
    func hideToast()
    func haptic(_ kind: String?)
    func share(_ files: [EngineEvent.SharedFile], completion: @escaping @MainActor (_ completed: Bool) -> Void)
    func copy(_ text: String)
    func fetch(_ request: HTTPRequest, completion: @escaping @MainActor (HTTPResponse?) -> Void)
    func locate(completion: @escaping @MainActor (_ latitude: Double?, _ longitude: Double?) -> Void)
    /// Selettore di file per «Importa» (PDF o backup): lista vuota se si annulla.
    func pickFiles(completion: @escaping @MainActor (_ files: [(name: String, mime: String, data: Data)]) -> Void)
    /// Foto di un giocatore, già ritagliata quadrata e ridotta: `nil` se si annulla.
    func pickPhoto(completion: @escaping @MainActor (_ jpegDataURL: String?) -> Void)
    /// Esegue `work` sul thread principale fra `seconds` secondi; restituisce come annullarlo.
    func schedule(after seconds: Double, _ work: @escaping @MainActor () -> Void) -> () -> Void
    func log(_ message: String)
}

/// Collega il motore al sistema: esegue i comandi dell'interfaccia, smaltisce le richieste del motore
/// (avvisi, condivisione, rete, posizione, timer) e pubblica la vista aggiornata.
@MainActor
public final class AppController {
    public static let weatherHost = "api.open-meteo.com"

    public private(set) var snapshot: ViewSnapshot?
    public var onSnapshot: ((ViewSnapshot) -> Void)?

    private let makeEngine: () throws -> Engine
    private var engine: Engine
    private weak var platform: PlatformServices?
    private let allowedHosts: Set<String>
    private var queue: [Command] = []
    private var running = false
    private let guardsTaps: Bool
    private var cancelTimer: (() -> Void)?
    private var reloadRequested = false
    /// Cambia a ogni riavvio del motore: le risposte chieste da quello di prima non vanno date a quello nuovo.
    private var generation = 0

    /// - Parameter allowedHosts: oltre al servizio meteo, il solo server a cui l'app può collegarsi (quello di sincronizzazione).
    /// - Parameter guardsTaps: non ascolta un secondo tocco nell'istante in cui la schermata cambia (nell'app sì; nelle prove i comandi arrivano di fila apposta).
    public init(platform: PlatformServices, allowedHosts: Set<String>, guardsTaps: Bool = false, makeEngine: @escaping () throws -> Engine) throws {
        self.guardsTaps = guardsTaps
        self.platform = platform
        self.allowedHosts = allowedHosts.union([Self.weatherHost])
        self.makeEngine = makeEngine
        self.engine = try makeEngine()
    }

    public func start() { perform { _ in } }

    /// Riavvia il motore sugli stessi dati (per esempio quando cambia l'account iCloud).
    public func restart() {
        reloadRequested = true
        perform { _ in }
    }

    /// Consegna una risposta al motore che l'ha chiesta, se è ancora quello.
    private func reply(_ asked: Int, _ command: @escaping (Engine) throws -> Void) {
        guard asked == generation else { return }
        perform(command)
    }

    /// Esegue un comando sul motore. Se arriva mentre se ne sta gestendo un altro, si mette in coda.
    public func perform(_ command: @escaping (Engine) throws -> Void) { enqueue(Command(run: command, quiet: false)) }

    /// `quiet`: un risveglio del motore (timer). La vista si ricalcola solo se è successo qualcosa.
    private struct Command { let run: (Engine) throws -> Void; let quiet: Bool }

    private func enqueue(_ command: Command) {
        queue.append(command)
        guard !running else { return }
        running = true
        defer { running = false }
        var redraw = false
        while !queue.isEmpty {
            let next = queue.removeFirst()
            do { try next.run(engine) } catch { platform?.log("comando non riuscito: \(error)") }
            let happened = handleEvents()
            if happened || !next.quiet { redraw = true }
            if reloadRequested { reload(); redraw = true }
        }
        if redraw { publish() }
    }

    public func tap(_ item: ActionItem) {
        let human = guardsTaps
        perform { try $0.perform(item, human: human) }
    }
    public func act(_ action: String, _ value: String? = nil, index: Int? = nil, x: Double? = nil, y: Double? = nil) {
        let human = guardsTaps
        perform { try $0.act(action, value, index: index, x: x, y: y, human: human) }
    }

    private func publish() {
        do {
            let view = try engine.snapshot()
            handleEvents()
            guard view != snapshot else { return }
            snapshot = view
            onSnapshot?(view)
        } catch { platform?.log("vista non leggibile: \(error)") }
    }

    /// La PWA «ricarica la pagina» (per esempio dopo aver cambiato account): qui si riavvia il motore sugli stessi dati.
    private func reload() {
        reloadRequested = false
        do {
            try engine.flush()
            engine = try makeEngine()
            generation += 1
            handleEvents()
        } catch { platform?.log("riavvio del motore non riuscito: \(error)") }
    }

    /// Restituisce `true` se il motore ha chiesto o cambiato qualcosa.
    @discardableResult
    private func handleEvents() -> Bool {
        let drained: DrainResult
        do { drained = try engine.drain() } catch { platform?.log("eventi non leggibili: \(error)"); return true }
        schedule(drained.nextTimer)
        for event in drained.events { handle(event) }
        return !drained.events.isEmpty
    }

    private func schedule(_ milliseconds: Double?) {
        cancelTimer?()
        cancelTimer = nil
        guard let milliseconds, let platform else { return }
        cancelTimer = platform.schedule(after: max(0.05, milliseconds / 1000)) { [weak self] in
            self?.enqueue(Command(run: { try $0.tick() }, quiet: true))
        }
    }

    private func handle(_ event: EngineEvent) {
        guard let platform else { return }
        let asked = generation
        switch event.type {
        case .changed: break
        case .toast: platform.showToast(event.message ?? "", button: event.undo == true ? event.label ?? "Annulla" : nil, isError: event.error ?? false)
        case .toastHide: platform.hideToast()
        case .haptic: platform.haptic(event.kind)
        case .share:
            let id = event.id ?? 0
            platform.share(event.files ?? []) { [weak self] completed in self?.reply(asked) { try $0.shareDone(id, completed: completed) } }
        case .download:
            if let name = event.name, let b64 = event.b64 {
                platform.share([EngineEvent.SharedFile(name: name, mime: event.mime ?? "application/octet-stream", b64: b64)]) { _ in }
            }
        case .clipboard: platform.copy(event.text ?? "")
        case .fetch: fetch(event)
        case .geolocate:
            let id = event.id ?? 0
            platform.locate { [weak self] latitude, longitude in self?.reply(asked) { try $0.locationDone(id, latitude: latitude, longitude: longitude) } }
        case .pickFile:
            platform.pickFiles { [weak self] files in
                guard !files.isEmpty else { return }
                self?.reply(asked) { try $0.importFiles(files) }
            }
        case .pickPhoto:
            guard let player = event.player else { break }
            platform.pickPhoto { [weak self] dataURL in
                guard let dataURL else { return }
                self?.reply(asked) { try $0.setPhoto(player: player, jpegDataURL: dataURL) }
            }
        case .reload: reloadRequested = true
        case .error: platform.log(event.message ?? "errore del motore")
        }
    }

    private func fetch(_ event: EngineEvent) {
        let id = event.id ?? 0
        guard let url = event.url.flatMap(URL.init(string:)), url.scheme == "https", let host = url.host, allowedHosts.contains(host) else {
            platform?.log("richiesta di rete rifiutata: \(event.url ?? "senza indirizzo")")
            queue.append(Command(run: { try $0.fetchFailed(id) }, quiet: false))
            return
        }
        let request = HTTPRequest(url: url, method: event.method ?? "GET", headers: event.headers ?? [:], body: event.body.map { Data($0.utf8) })
        let asked = generation
        platform?.fetch(request) { [weak self] response in
            self?.reply(asked) { engine in
                if let response { try engine.fetchDone(id, status: response.status, body: response.body) }
                else { try engine.fetchFailed(id) }
            }
        }
    }
}

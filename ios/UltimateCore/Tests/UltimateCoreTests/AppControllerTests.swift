import XCTest
@testable import UltimateCore

@MainActor
final class FakePlatform: PlatformServices {
    /// Se c'è, le richieste all'indirizzo iCloud vanno al ponte, come nell'app.
    var cloud: CloudGateway?
    var pending = 0
    var toasts: [String] = [], logs: [String] = [], copied: [String] = []
    var shared: [[EngineEvent.SharedFile]] = [], requests: [HTTPRequest] = []
    var timers: [Int: @MainActor () -> Void] = [:]
    private var nextTimer = 0
    var response: (HTTPRequest) -> HTTPResponse? = { _ in nil }

    func showToast(_ message: String, button: String?, isError: Bool) { toasts.append(message) }
    func hideToast() {}
    func haptic(_ kind: String?) {}
    func share(_ files: [EngineEvent.SharedFile], completion: @escaping @MainActor (Bool) -> Void) { shared.append(files); completion(true) }
    func copy(_ text: String) { copied.append(text) }
    func fetch(_ request: HTTPRequest, completion: @escaping @MainActor (HTTPResponse?) -> Void) {
        requests.append(request)
        guard let cloud, request.url.host == CloudGateway.host else { completion(response(request)); return }
        pending += 1
        Task { @MainActor in
            let result = await cloud.handle(request)
            self.pending -= 1
            completion(result)
        }
    }
    func locate(completion: @escaping @MainActor (Double?, Double?) -> Void) { completion(nil, nil) }
    var files: [(name: String, mime: String, data: Data)] = []
    func pickFiles(completion: @escaping @MainActor ([(name: String, mime: String, data: Data)]) -> Void) { completion(files) }
    func pickPhoto(completion: @escaping @MainActor (String?) -> Void) { completion(nil) }
    func schedule(after seconds: Double, _ work: @escaping @MainActor () -> Void) -> () -> Void {
        nextTimer += 1
        let id = nextTimer
        timers[id] = work
        return { [weak self] in self?.timers[id] = nil }
    }
    func log(_ message: String) { logs.append(message) }
}

@MainActor
final class AppControllerTests: XCTestCase {
    private func make(_ platform: FakePlatform, store: KeyValueStore = MemoryStore(), sync: String? = nil, allowed: Set<String> = []) throws -> AppController {
        let controller = try AppController(platform: platform, allowedHosts: allowed) {
            try Engine(store: store, configuration: .init(syncURL: sync, syncKey: sync == nil ? nil : "chiave-di-prova"))
        }
        controller.start()
        return controller
    }

    private func login(_ controller: AppController) {
        controller.act("tab", "set")
        controller.act("syin")
        controller.perform { try $0.input("syem", "prova@example.com") }
        controller.perform { try $0.input("sypwd", "password-di-prova", secure: true) }
        controller.act("sypw")
    }

    func testPubblicaLaVistaEUnSoloTimerAllaVolta() async throws {
        let platform = FakePlatform()
        var published: [ViewSnapshot] = []
        let controller = try make(platform)
        controller.onSnapshot = { published.append($0) }
        XCTAssertEqual(controller.snapshot?.name, "home")
        controller.act("tab", "team")
        XCTAssertEqual(published.last?.tab, "team")
        controller.perform { try $0.input("np", "Anna") }
        controller.act("add")
        XCTAssertLessThanOrEqual(platform.timers.count, 1)
        XCTAssertTrue(platform.logs.isEmpty, platform.logs.joined(separator: "\n"))
    }

    func testNuovaPartitaChiestaDaFuoriApreIlModulo() async throws {
        let platform = FakePlatform()
        let controller = try make(platform)
        controller.act("tab", "team")
        controller.perform { try $0.shortcut("create") }
        XCTAssertEqual(controller.snapshot?.form, true)
        XCTAssertTrue(platform.logs.isEmpty, platform.logs.joined(separator: "\n"))
    }

    func testBackupECopiaDelReport() async throws {
        let platform = FakePlatform()
        let controller = try make(platform)
        controller.act("tab", "team")
        controller.perform { try $0.input("np", "Anna") }
        controller.act("add")
        controller.act("tab", "set")
        controller.act("bkdl")
        XCTAssertEqual(platform.shared.count, 1)
        XCTAssertTrue(platform.shared[0][0].name.hasSuffix(".json"), platform.shared[0][0].name)
        XCTAssertTrue(String(decoding: platform.shared[0][0].data, as: UTF8.self).contains("Anna"))
    }

    func testImportaUnBackupSceltoDalSistema() async throws {
        let source = FakePlatform()
        let first = try make(source)
        first.act("tab", "team")
        first.perform { try $0.input("np", "Anna") }
        first.act("add")
        first.act("tab", "set")
        first.act("bkdl")
        let backup = try XCTUnwrap(source.shared.first?.first)

        let target = FakePlatform()
        target.files = [(backup.name, backup.mime, backup.data)]
        let store = MemoryStore()
        let second = try make(target, store: store)
        second.act("impick")
        XCTAssertTrue(target.logs.isEmpty, target.logs.joined(separator: "\n"))
        struct State: Decodable { struct Data_: Decodable { struct Player: Decodable { let name: String }; let roster: [Player] }; let S: Data_ }
        var names: [String] = []
        second.perform { names = try $0.query("state", as: State.self).S.roster.map(\.name) }
        XCTAssertEqual(names, ["Anna"], "modale: \(second.snapshot?.modal?.title ?? "nessuna"); avvisi: \(target.toasts)")
    }

    func testRifiutaRichiesteVersoServerNonPrevisti() async throws {
        let platform = FakePlatform()
        // il motore è configurato verso un server che l'app non ha autorizzato
        let controller = try make(platform, sync: "https://altro.example", allowed: ["previsto.example"])
        login(controller)
        XCTAssertTrue(platform.requests.isEmpty)
        XCTAssertTrue(platform.logs.contains { $0.contains("rifiutata") }, platform.logs.joined(separator: "\n"))
    }

    func testRichiestaConsentitaArrivaAlSistema() async throws {
        let platform = FakePlatform()
        platform.response = { _ in HTTPResponse(status: 400, body: "{\"error_description\":\"Invalid login credentials\"}") }
        let controller = try make(platform, sync: "https://previsto.example", allowed: ["previsto.example"])
        login(controller)
        XCTAssertEqual(platform.requests.first?.url.host, "previsto.example")
        XCTAssertEqual(platform.requests.first?.method, "POST")
    }
}

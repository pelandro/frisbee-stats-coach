import XCTest
@testable import UltimateCore

/// iCloud finto: in memoria, con lo stesso «scrivi solo se non è cambiato» di CloudKit.
private final class MemoryCloud: CloudStore {
    final class Tag { let version: Int; init(_ version: Int) { self.version = version } }
    private(set) var docs: [String: (record: CloudRecord, version: Int)] = [:]
    var failure: CloudStoreError?
    /// Fa qualcosa «mentre la scrittura è in corso», come un altro dispositivo.
    var beforeSave: (() -> Void)?

    func put(_ record: CloudRecord) { docs[record.id] = (record, (docs[record.id]?.version ?? 0) + 1) }

    private func tagged(_ entry: (record: CloudRecord, version: Int), data: Bool) -> CloudRecord {
        var r = entry.record
        r.tag = Tag(entry.version)
        if !data { r.data = nil }
        return r
    }
    func index() async throws -> [CloudRecord] {
        if let failure { throw failure }
        return docs.values.map { tagged($0, data: false) }
    }
    func records(_ ids: [String]) async throws -> [CloudRecord] {
        if let failure { throw failure }
        return ids.compactMap { docs[$0].map { tagged($0, data: true) } }
    }
    func save(_ records: [CloudRecord]) async throws -> Set<String> {
        beforeSave?()
        beforeSave = nil
        var refused: Set<String> = []
        for r in records {
            if docs[r.id]?.version != (r.tag as? Tag)?.version { refused.insert(r.id) } else { put(r) }
        }
        return refused
    }
}

final class CloudTests: XCTestCase {
    private func request(_ method: String, _ path: String, _ body: String? = nil) -> HTTPRequest {
        HTTPRequest(url: URL(string: "https://\(CloudGateway.host)\(path)")!, method: method, headers: [:], body: body.map { Data($0.utf8) })
    }
    private func put(_ gateway: CloudGateway, _ docs: String) async throws -> [[String: Any]] {
        let response = await gateway.handle(request("POST", "/rest/v1/rpc/put_docs", "{\"p_docs\":\(docs)}"))
        XCTAssertEqual(response?.status, 200)
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(try XCTUnwrap(response).body.utf8)) as? [[String: Any]])
    }

    func testScriveSoloSeLaVersioneNotaEAncoraQuella() async throws {
        let cloud = MemoryCloud()
        let gateway = CloudGateway(store: cloud)
        var out = try await put(gateway, #"[{"id":"g_1","u":10,"base":0,"data":{"name":"uno"}}]"#)
        XCTAssertEqual(out[0]["ok"] as? Bool, true)
        out = try await put(gateway, #"[{"id":"g_1","u":20,"base":10,"data":{"name":"due"}}]"#)
        XCTAssertEqual(out[0]["ok"] as? Bool, true)
        // chi conosceva ancora la versione 10 non sovrascrive
        out = try await put(gateway, #"[{"id":"g_1","u":30,"base":10,"data":{"name":"tre"}}]"#)
        XCTAssertEqual(out[0]["ok"] as? Bool, false)
        XCTAssertEqual(out[0]["u"] as? Int, 20)
        // una versione più vecchia non sovrascrive mai
        out = try await put(gateway, #"[{"id":"g_1","u":5,"base":20,"data":{}}]"#)
        XCTAssertEqual(out[0]["ok"] as? Bool, false)
        XCTAssertEqual(cloud.docs["g_1"]?.record.u, 20)
    }

    func testModificaNelFrattempoDaUnAltroDispositivo() async throws {
        let cloud = MemoryCloud()
        cloud.put(CloudRecord(id: "g_1", u: 10, data: Data("{}".utf8)))
        cloud.beforeSave = { cloud.put(CloudRecord(id: "g_1", u: 15, data: Data("{}".utf8))) }
        let out = try await put(CloudGateway(store: cloud), #"[{"id":"g_1","u":20,"base":10,"data":{}},{"id":"g_2","u":1,"base":0,"data":{}}]"#)
        XCTAssertEqual(out[0]["ok"] as? Bool, false)
        XCTAssertEqual(out[0]["u"] as? Int, 15)
        XCTAssertEqual(out[1]["ok"] as? Bool, true)
    }

    func testElencoSenzaContenutoEDocumentiConContenuto() async throws {
        let cloud = MemoryCloud()
        let gateway = CloudGateway(store: cloud)
        _ = try await put(gateway, #"[{"id":"roster","u":3,"base":0,"data":{"list":[]}},{"id":"g_a","u":4,"base":0,"deleted":true}]"#)
        let listResponse = await gateway.handle(request("GET", "/rest/v1/docs?select=id,u,deleted&order=id.asc&limit=1000&offset=0"))
        let list = try XCTUnwrap(listResponse)
        XCTAssertFalse(list.body.contains("list"))
        XCTAssertTrue(list.body.contains("g_a") && list.body.contains("roster"))
        let oneResponse = await gateway.handle(request("GET", "/rest/v1/docs?select=id,u,deleted,data&id=in.(roster,g_nonesiste)"))
        let one = try XCTUnwrap(oneResponse)
        XCTAssertTrue(one.body.contains("\"list\""))
        XCTAssertFalse(one.body.contains("g_nonesiste"))
    }

    func testErroriERichiesteSbagliate() async throws {
        let cloud = MemoryCloud()
        let gateway = CloudGateway(store: cloud)
        var full = false
        gateway.onFull = { full = true }
        let listing = request("GET", "/rest/v1/docs?select=id,u,deleted")
        cloud.failure = .offline
        let offline = await gateway.handle(listing)
        XCTAssertNil(offline)
        cloud.failure = .unavailable
        let unavailable = await gateway.handle(listing)
        XCTAssertEqual(unavailable?.status, 503)
        cloud.failure = .full
        let noSpace = await gateway.handle(listing)
        XCTAssertEqual(noSpace?.status, 507)
        XCTAssertTrue(full)
        cloud.failure = nil
        let badID = await gateway.handle(request("POST", "/rest/v1/rpc/put_docs", #"{"p_docs":[{"id":"../x","u":1,"data":{}}]}"#))
        XCTAssertEqual(badID?.status, 400)
        let unknown = await gateway.handle(request("GET", "/altro"))
        XCTAssertEqual(unknown?.status, 404)
    }
}

/// Due dispositivi completi (motore, controllore, ponte iCloud) sullo stesso iCloud finto.
@MainActor
final class CloudDevicesTests: XCTestCase {
    @MainActor
    private final class Device {
        let platform = FakePlatform()
        let controller: AppController
        init(_ gateway: CloudGateway, user: String = "apple-1", store: KeyValueStore = MemoryStore()) throws {
            platform.cloud = gateway
            controller = try AppController(platform: platform, allowedHosts: [CloudGateway.host]) {
                try Engine(store: store, configuration: .init(cloudUser: user))
            }
            controller.start()
        }
        /// Lascia passare il tempo vero (i timer del motore seguono l'orologio): invio dopo 0,8 s, primo giro dopo 1,5 s.
        func settle() async throws {
            for _ in 0..<2 {
                try await Task.sleep(nanoseconds: 1_600_000_000)
                let due = platform.timers
                platform.timers = [:]
                for key in due.keys.sorted() { due[key]?() }
                for _ in 0..<100 {
                    try await Task.sleep(nanoseconds: 10_000_000)
                    if platform.pending == 0 { break }
                }
            }
        }
        func add(_ name: String) {
            controller.act("tab", "team")
            controller.perform { try $0.input("np", name) }
            controller.act("add")
        }
    }

    func testLaRosaPassaDaUnDispositivoAllAltro() async throws {
        let gateway = CloudGateway(store: MemoryCloud())
        let phone = try Device(gateway)
        try await phone.settle()
        phone.add("Anna")
        try await phone.settle()
        let pad = try Device(gateway)
        try await pad.settle()
        pad.controller.act("tab", "team")
        let text = String(describing: pad.controller.snapshot?.blocks)
        XCTAssertTrue(text.contains("Anna"), text)
        XCTAssertNil(pad.controller.snapshot?.modal)
    }
}

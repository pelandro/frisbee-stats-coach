import XCTest
@testable import UltimateCore

/// Gli stessi passi della PWA, eseguiti dal codice Swift che gira sul telefono. Solo dati inventati.
final class EngineTests: XCTestCase {
    private struct State: Decodable {
        struct S: Decodable {
            struct Player: Decodable { let id: String; let name: String }
            struct Point: Decodable { let players: [String] }
            struct Game: Decodable { let id: String; let name: String; let cur: Point?; let points: [Point] }
            let roster: [Player]
            let games: [Game]
        }
        let S: S
    }

    private func addPlayers(_ engine: Engine, _ names: [String]) throws {
        try engine.act("tab", "team")
        for name in names { try engine.input("np", name); try engine.act("add") }
    }
    private let names = ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Giulia", "Hugo"]

    private func playOnePoint(_ engine: Engine) throws {
        try addPlayers(engine, names)
        try engine.act("tab", "home"); try engine.act("newg"); try engine.input("nn", "vs Prova")
        try engine.act("nfm", "grass"); try engine.act("nff", "O"); try engine.act("nfc")
        let ids = try engine.query("state", as: State.self).S.roster.map(\.id)
        for id in ids.prefix(7) { try engine.act("tog", id) }
        try engine.act("start"); try engine.act("goal")
        try engine.act("pick", ids[0]); try engine.act("pick", ids[1])
    }

    func testPartitaERiavvio() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("fsc-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        do {
            let engine = try Engine(store: try FileStore(directory: directory))
            try playOnePoint(engine)
            let errors = try engine.drain().events.filter { $0.type == .error }
            XCTAssertEqual(errors.count, 0, errors.compactMap(\.message).joined(separator: "\n"))
        }
        // un secondo motore legge dal disco, come dopo una chiusura dell'app
        let engine = try Engine(store: try FileStore(directory: directory))
        let state = try engine.query("state", as: State.self)
        XCTAssertEqual(state.S.roster.map(\.name), names)
        XCTAssertEqual(state.S.games.first?.name, "vs Prova")
        XCTAssertEqual(state.S.games.first?.points.count, 1)
    }

    func testTestiConEmojiEAccentiRestanoIdentici() throws {
        let store = MemoryStore()
        let engine = try Engine(store: store)
        try addPlayers(engine, ["Zoë 🥏 Ünal"])
        let again = try Engine(store: store)
        XCTAssertEqual(try again.query("state", as: State.self).S.roster.first?.name, "Zoë 🥏 Ünal")
    }

    func testBackupEPDFArrivanoComeFile() throws {
        let engine = try Engine(store: MemoryStore())
        try playOnePoint(engine)
        _ = try engine.drain()
        try engine.act("tab", "set"); try engine.act("bkdl")
        let share = try XCTUnwrap(try engine.drain().events.first { $0.type == .share })
        let backup = try XCTUnwrap(share.files?.first)
        XCTAssertTrue(backup.name.hasSuffix(".json"))
        XCTAssertNotNil(try JSONSerialization.jsonObject(with: backup.data) as? [String: Any])
        try engine.shareDone(try XCTUnwrap(share.id), completed: true)

        // il backup si reimporta in un'app vuota
        let other = try Engine(store: MemoryStore())
        try other.importFiles([(name: backup.name, mime: "application/json", data: backup.data)])
        _ = try other.drain()
        XCTAssertEqual(try other.query("state", as: State.self).S.games.count, 1)

        let id = try engine.query("state", as: State.self).S.games[0].id
        try engine.act("pdf", id)
        let pdf = try XCTUnwrap(try engine.drain().events.first { $0.type == .share }?.files?.first)
        XCTAssertEqual(pdf.data.prefix(4), Data("%PDF".utf8))
    }

    func testContoDelTimeoutENumeroModificabile() throws {
        let engine = try Engine(store: MemoryStore())
        try playOnePoint(engine)
        XCTAssertNil(try engine.snapshot().live?.timeouts?.countdown)
        try engine.act("tmo", "us")
        let count = try XCTUnwrap(try engine.snapshot().live?.timeouts?.countdown)
        XCTAssertEqual(count.end - count.start, 75_000, accuracy: 1)
        try engine.act(count.more.a, count.more.v)
        let longer = try XCTUnwrap(try engine.snapshot().live?.timeouts?.countdown)
        XCTAssertEqual(longer.end - longer.start, 90_000, accuracy: 1)
        try engine.act(longer.close.a, longer.close.v)
        XCTAssertNil(try engine.snapshot().live?.timeouts?.countdown)
    }

    func testImmagineDellaPartitaArrivaComeDati() throws {
        let engine = try Engine(store: MemoryStore())
        try playOnePoint(engine)
        let id = try XCTUnwrap(try engine.query("state", as: State.self).S.games.first?.id)
        _ = try engine.drain()
        try engine.act("img", id)
        let file = try XCTUnwrap(try engine.drain().events.first { $0.type == .share }?.files?.first)
        XCTAssertEqual(file.mime, StaffCard.mime)
        XCTAssertTrue(file.name.hasSuffix(".png"))
        let card = try JSONDecoder().decode(StaffCard.self, from: file.data)
        XCTAssertEqual([card.us, card.them], [1, 0])
        XCTAssertEqual(card.tiles.count, 4)
        XCTAssertFalse(card.top.isEmpty)
    }

    func testScritturaNonRiuscitaSegnalata() throws {
        let store = MemoryStore()
        store.failWrites = true
        let engine = try Engine(store: store)
        try addPlayers(engine, ["Anna"])
        struct Sys: Decodable { struct SYS: Decodable { let localOk: Bool? }; let SYS: SYS }
        XCTAssertEqual(try engine.query("state", as: Sys.self).SYS.localOk, false)
    }

    func testSenzaICloudNessunServizioOnline() throws {
        XCTAssertEqual(try Engine(store: MemoryStore()).syncHost(), "")
        XCTAssertEqual(try Engine(store: MemoryStore(), configuration: .init(cloudUser: "apple-1")).syncHost(), CloudGateway.host)
    }
}

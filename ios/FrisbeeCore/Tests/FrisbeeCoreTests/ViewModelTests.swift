import XCTest
@testable import FrisbeeCore

/// Le viste che il motore produce si devono leggere con i tipi che usa l'interfaccia, in tutte le schermate.
final class ViewModelTests: XCTestCase {
    private func items(_ blocks: [Block]) -> [ActionItem] {
        blocks.flatMap { block -> [ActionItem] in
            switch block {
            case .buttons(_, let items): return items
            case .card(let inner): return self.items(inner)
            case .table(let rows): return rows.compactMap(\.action) + rows.flatMap { $0.cells.compactMap(\.action) }
            default: return []
            }
        }
    }

    func testDallaPrimaAperturaAllaFineDellaPartita() throws {
        let engine = try Engine(store: MemoryStore())
        var view = try engine.snapshot()
        XCTAssertEqual(view.name, "home")
        XCTAssertEqual(view.home?.welcome?.action.v, "team")

        try engine.act("tab", "team")
        view = try engine.snapshot()
        XCTAssertEqual(view.name, "document")
        XCTAssertTrue(items(view.blocks).contains { $0.a == "add" })
        for name in ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Giulia"] {
            try engine.input("np", name); try engine.act("add")
        }
        for tab in ["all", "set", "team", "home"] {
            try engine.act("tab", tab)
            _ = try engine.snapshot()
        }
        try engine.act("newg")
        view = try engine.snapshot()
        XCTAssertTrue(view.form)
        let grass = try XCTUnwrap(items(view.blocks).first { $0.a == "nfm" && $0.v == "grass" })
        try engine.perform(grass)
        try engine.act("nfc")

        view = try engine.snapshot()
        XCTAssertEqual(view.name, "live")
        var setup = try XCTUnwrap(view.live?.setup)
        XCTAssertTrue(setup.start.isOff)
        for player in setup.sections.flatMap(\.players) { try engine.act("tog", player.id) }
        try engine.act("typ", "O")
        setup = try XCTUnwrap(try engine.snapshot().live?.setup)
        XCTAssertEqual(setup.selected, 7)
        XCTAssertFalse(setup.start.isOff)
        try engine.perform(setup.start)

        let point = try XCTUnwrap(try engine.snapshot().live?.point)
        XCTAssertEqual(point.possession, "us")
        try engine.perform(try XCTUnwrap(point.main.first { $0.a == "goal" }))
        var modal = try XCTUnwrap(try engine.snapshot().modal)
        let scorer = try XCTUnwrap(items(modal.blocks).first { $0.a == "pick" })
        try engine.perform(scorer)
        modal = try XCTUnwrap(try engine.snapshot().modal)
        try engine.perform(try XCTUnwrap(items(modal.blocks).first { $0.a == "pick" }))

        view = try engine.snapshot()
        XCTAssertNil(view.modal)
        XCTAssertEqual(view.live?.us, 1)
        XCTAssertFalse(try XCTUnwrap(view.live?.recap).isEmpty)
        try engine.act("tab", "stats")
        XCTAssertFalse(try engine.snapshot().blocks.isEmpty)
        try engine.act("tab", "game")
        try engine.act("endg")
        XCTAssertNotNil(try engine.snapshot().modal)
        XCTAssertEqual(try engine.drain().events.filter { $0.type == .error }.count, 0)
    }
}

import XCTest
@testable import UltimateCore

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

    private func drawings(_ blocks: [Block]) -> [Drawing] {
        blocks.flatMap { block -> [Drawing] in
            switch block {
            case .drawing(let d): return [d]
            case .card(let inner): return self.drawings(inner)
            default: return []
            }
        }
    }

    func testLetturaDeiTracciati() {
        XCTAssertEqual(PathCommand.parse("M 1 2 L 3 4 Z"), [.move(1, 2), .line(3, 4), .close])
        XCTAssertEqual(PathCommand.parse("M 0 0 C 1 1 2 2 3 3 Q 4 4 5 5"), [.move(0, 0), .curve(1, 1, 2, 2, 3, 3), .quad(4, 4, 5, 5)])
        XCTAssertEqual(PathCommand.parse("M 1"), [])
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
        // seconda meta (in difesa): pull e subito dopo meta subita, chiudendo i pannelli che si aprono
        try engine.act("sellast")
        try engine.perform(try XCTUnwrap(try engine.snapshot().live?.setup?.start))
        for action in ["pull", "them"] {
            try engine.act(action)
            for _ in 0..<4 {
                guard let modal = try engine.snapshot().modal else { break }
                let choices = items(modal.blocks)
                try engine.perform(try XCTUnwrap(choices.first { $0.a == "pick" } ?? choices.first))
            }
        }
        XCTAssertEqual(try engine.snapshot().live?.them, 1)
        try engine.act("tab", "stats")
        let drawings = drawings(try engine.snapshot().blocks)
        XCTAssertFalse(drawings.isEmpty, "il grafico dell'andamento deve arrivare come disegno")
        for op in drawings.flatMap(\.ops) where op.k == "shape" {
            XCTAssertFalse(PathCommand.parse(op.d ?? "").isEmpty, op.d ?? "")
        }
        try engine.act("tab", "game")
        // in parità la partita non si può chiudere: il tasto è spento e dice perché
        let end = try XCTUnwrap(try engine.snapshot().live?.end)
        XCTAssertTrue(end.isOff)
        XCTAssertNotNil(end.why)
        try engine.perform(end)
        XCTAssertNil(try engine.snapshot().modal)
        XCTAssertEqual(try engine.drain().events.filter { $0.type == .error }.count, 0)
    }
}

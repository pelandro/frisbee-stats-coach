import XCTest
@testable import UltimateCore

/// Le viste che il motore produce si devono leggere con i tipi che usa l'interfaccia, in tutte le schermate.
final class ViewModelTests: XCTestCase {
    private func items(_ blocks: [Block]) -> [ActionItem] {
        blocks.flatMap { block -> [ActionItem] in
            switch block {
            case .buttons(_, let items): return items
            case .table(let table): return table.rows.compactMap(\.action) + table.rows.flatMap { $0.cells.compactMap(\.action) }
            default: return self.items(block.children)
            }
        }
    }

    private func drawings(_ blocks: [Block]) -> [Drawing] {
        blocks.flatMap { block -> [Drawing] in
            if case .drawing(let drawing) = block { return [drawing] }
            return self.drawings(block.children)
        }
    }

    func testIconeNelleScritte() {
        XCTAssertEqual(IconText.pieces("🏃 Attacco · ⏱ 2:10"), [.symbol("arrow.right"), .text("Attacco · "), .symbol("stopwatch"), .text("2:10")])
        XCTAssertEqual(IconText.split("⚙️ Personalizzata").text, "Personalizzata")
        XCTAssertEqual(IconText.split("⚙️ Personalizzata").symbol, "slider.horizontal.3")
        XCTAssertNil(IconText.split("Anna 🩹").symbol)
        XCTAssertEqual(IconText.spoken("＋ Crea partita"), "Crea partita")
        XCTAssertEqual(IconText.pieces("⭐ 2"), [.text("⭐ 2")])
    }

    /// Tutte le schermate preparate da `ios/engine/test/stati.mjs`, se la cartella è indicata (sul Mac di GitHub e in locale).
    func testSchermatePreparate() throws {
        guard let folder = ProcessInfo.processInfo.environment["STATI"] else { throw XCTSkip("nessuna cartella di stati") }
        let files = try FileManager.default.contentsOfDirectory(atPath: folder).filter { $0.hasSuffix(".json") }
        XCTAssertGreaterThan(files.count, 50)
        for file in files {
            let data = try Data(contentsOf: URL(fileURLWithPath: folder).appendingPathComponent(file))
            XCTAssertNoThrow(try JSONDecoder().decode(ViewSnapshot.self, from: data), file)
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
        // il numero di timeout si cambia da qui; la partita si può chiudere anche in parità, dopo conferma
        try engine.perform(try XCTUnwrap(try engine.snapshot().live?.timeouts?.limit?.more))
        XCTAssertEqual(try engine.snapshot().live?.timeouts?.limit?.label, "Timeout per squadra · 3")
        let end = try XCTUnwrap(try engine.snapshot().live?.end)
        XCTAssertFalse(end.isOff)
        try engine.perform(end)
        XCTAssertEqual(try engine.snapshot().modal?.title, "Terminare la partita?")
        XCTAssertEqual(try engine.drain().events.filter { $0.type == .error }.count, 0)
    }
}

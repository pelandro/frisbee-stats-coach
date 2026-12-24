import XCTest

/// Percorre le schermate principali nel simulatore con dati inventati e le fotografa in /tmp/shots.
final class ScreensUITests: XCTestCase {
    private let app = XCUIApplication()
    private let folder = URL(fileURLWithPath: "/tmp/shots", isDirectory: true)

    override func setUpWithError() throws {
        continueAfterFailure = false
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    private func shot(_ name: String) {
        Thread.sleep(forTimeInterval: 1)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appendingPathComponent("\(name).png"))
    }

    private func element(_ query: XCUIElementQuery, _ format: String, _ value: String) -> XCUIElement {
        query.matching(NSPredicate(format: format, value)).firstMatch
    }

    /// Scorre finché il tasto non è toccabile, poi lo tocca.
    private func tap(_ target: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(target.waitForExistence(timeout: 20), "manca: \(target)", file: file, line: line)
        var tries = 0
        while !target.isHittable && tries < 8 { app.swipeUp(); tries += 1 }
        target.tap()
    }

    /// Come `tap`, ma prima porta l'elemento sopra il tasto fisso in basso: lì sotto il tocco andrebbe al tasto.
    private func tap(_ target: XCUIElement, above dock: XCUIElement) {
        XCTAssertTrue(target.waitForExistence(timeout: 20), "manca: \(target)")
        var tries = 0
        while target.frame.maxY > dock.frame.minY - 8 && tries < 6 {
            let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6))
            from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)))
            tries += 1
        }
        target.tap()
    }

    override func tearDown() {
        if (testRun?.failureCount ?? 0) > 0 { shot("99-dove-si-e-fermata") }
        super.tearDown()
    }

    private func button(_ label: String) -> XCUIElement { app.buttons[label].firstMatch }

    func testPercorsoPrincipale() throws {
        app.launch()
        shot("01-benvenuto")

        tap(button("Aggiungi i giocatori"))
        let name = app.textFields["Nome del nuovo giocatore"]
        for player in ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Giulia"] {
            tap(name)
            name.typeText(player)
            tap(button("Aggiungi"))
        }
        XCTAssertTrue(app.staticTexts["Rosa · 7 giocatori"].waitForExistence(timeout: 10))
        tap(button("Fine"))
        XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
        shot("02-squadra")

        tap(app.tabBars.buttons["Partite"])
        tap(button("Crea la prima partita"))
        tap(element(app.buttons, "label CONTAINS %@", "Grass"))
        shot("03-nuova-partita")
        tap(button("Crea partita"))

        tap(button("Attacco"))
        for player in ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Giulia"] {
            // «Anna» se non ha numero né ruolo, altrimenti «Anna, numero 1, …»
            tap(app.buttons.matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", player, player + ",")).firstMatch, above: element(app.descendants(matching: .any), "label BEGINSWITH %@", "Giocatori: "))   // la guida sta sopra il tasto
        }
        XCTAssertTrue(button("Inizia meta").waitForExistence(timeout: 10), "la linea non è completa")
        shot("04-linea")
        tap(element(app.buttons, "label CONTAINS %@", "Inizia"))
        XCTAssertTrue(element(app.staticTexts, "label CONTAINS %@", "Disco nostro").waitForExistence(timeout: 10))
        shot("05-meta")
        tap(button("Goal"))
        shot("06-dopo-il-tocco")
        // chi ha segnato e chi ha fatto l'assist, se richiesto
        for player in ["Anna", "Bruno"] {
            let choice = button(player)
            if choice.waitForExistence(timeout: 3), choice.isHittable { choice.tap() }
        }
        shot("07-prossima-meta")

        // blocco schermo: il punteggio della partita in corso
        XCUIDevice.shared.press(.home)
        Thread.sleep(forTimeInterval: 8)
        shot("08-fuori-dall-app")
        // che cosa c'è sulla schermata Home (compresa l'eventuale Dynamic Island), per la diagnosi
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        try? home.debugDescription.write(to: folder.appendingPathComponent("schermata-home.txt"), atomically: true, encoding: .utf8)
        // tenendo premuta la Dynamic Island il punteggio si apre
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.037)).press(forDuration: 1.5)
        Thread.sleep(forTimeInterval: 2)
        shot("08-punteggio-aperto")
        XCUIDevice.shared.press(.home)
        app.activate()

        tap(button("Partite"))
        tap(app.tabBars.buttons["Impostazioni"])
        shot("09-impostazioni")
        app.swipeUp(); app.swipeUp(); app.swipeUp(); app.swipeUp()
        shot("10-su-questo-dispositivo")
        XCTAssertTrue(app.staticTexts["Su questo dispositivo"].exists)

        tap(app.tabBars.buttons["Generali"])
        shot("11-statistiche-generali")
    }
}

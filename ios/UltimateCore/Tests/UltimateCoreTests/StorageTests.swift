import XCTest
@testable import UltimateCore

final class StorageTests: XCTestCase {
    func testNomiDeiFileSenzaPercorsi() {
        for key in ["ult-stats2", "ult-stats2.corrupt-ab/../..", "ult-acct.a b"] {
            let name = FileStore.fileName(for: key)
            XCTAssertFalse(name.contains("/"))
            XCTAssertFalse(name.hasPrefix("."))
            XCTAssertEqual(FileStore.key(forFileName: name), key)
        }
    }

    func testScritturaLetturaERimozione() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("fsc-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let store = try FileStore(directory: directory)
        XCTAssertTrue(store.set("uno", forKey: "a"))
        XCTAssertEqual(try FileStore(directory: directory).value(forKey: "a"), "uno")
        XCTAssertEqual(store.keys(), ["a"])
        store.remove("a")
        XCTAssertNil(store.value(forKey: "a"))
    }

    /// Un file dei dati che c'è ma non si legge non deve sembrare «nessun dato»: l'app partirebbe vuota e lo coprirebbe.
    func testFileIllegibileFermaLAvvio() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("fsc-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        // una cartella al posto del file: esiste, ma leggerla fallisce anche per l'amministratore
        try FileManager.default.createDirectory(at: directory.appendingPathComponent(FileStore.fileName(for: "ult-stats2")), withIntermediateDirectories: true)
        XCTAssertThrowsError(try FileStore(directory: directory)) { XCTAssertTrue(String(describing: $0).contains("ult-stats2")) }
        // le copie automatiche non bloccano: l'archivio principale basta
        try FileManager.default.removeItem(at: directory.appendingPathComponent(FileStore.fileName(for: "ult-stats2")))
        try FileManager.default.createDirectory(at: directory.appendingPathComponent(FileStore.fileName(for: "idb.snaps.x")), withIntermediateDirectories: true)
        XCTAssertNoThrow(try FileStore(directory: directory))
    }

    func testISegretiNonFinisconoNeiFile() {
        let main = MemoryStore(), secrets = MemoryStore()
        let store = SplitStore(main: main, secrets: secrets)
        XCTAssertTrue(store.set(#"{"access":"GETTONE"}"#, forKey: "ult-auth"))
        XCTAssertNil(main.value(forKey: "ult-auth"))

        // un cassetto con dentro testo che «sembra» un campo sess, per non farsi ingannare
        let drawer = #"{"v":1,"email":"a\"sess\":{","sync":{"sess":1},"sess":{"refresh":"GETTONE2","n":{"x":"}"}},"state":"{\"sess\":2}"}"#
        XCTAssertTrue(store.set(drawer, forKey: "ult-acct.u1"))
        XCTAssertFalse(main.value(forKey: "ult-acct.u1")!.contains("GETTONE2"))
        XCTAssertEqual(store.value(forKey: "ult-acct.u1"), drawer)

        let empty = #"{"v":1,"sess":null,"state":""}"#
        XCTAssertTrue(store.set(empty, forKey: "ult-acct.u1"))
        XCTAssertEqual(store.value(forKey: "ult-acct.u1"), empty)
        XCTAssertNil(secrets.value(forKey: "ult-acct.u1"))

        store.remove("ult-auth")
        XCTAssertNil(store.value(forKey: "ult-auth"))
    }
}

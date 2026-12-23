import CloudKit
import UltimateCore

/// I documenti nel database **privato** di iCloud dell'utente: li legge solo chi ha quell'account Apple,
/// non passano da server nostri. Un record per documento (rosa, o una partita) in una zona dedicata.
actor CloudKitStore: CloudStore {
    private let database = CKContainer.default().privateCloudDatabase
    private let zoneID = CKRecordZone.ID(zoneName: "Docs", ownerName: CKCurrentUserDefaultName)
    private var zoneReady = false
    /// L'elenco, aggiornato scaricando solo le differenze dall'ultima volta.
    private var known: [String: (u: Int64, deleted: Bool)] = [:]
    private var changeToken: CKServerChangeToken?

    private func recordID(_ id: String) -> CKRecord.ID { CKRecord.ID(recordName: id, zoneID: zoneID) }

    private func ensureZone() async throws {
        guard !zoneReady else { return }
        let result = try await database.modifyRecordZones(saving: [CKRecordZone(zoneID: zoneID)], deleting: [])
        for zone in result.saveResults.values { _ = try zone.get() }
        zoneReady = true
    }

    func index() async throws -> [CloudRecord] {
        try await translating {
            try await ensureZone()
            do { try await readChanges() } catch let error as CKError where Self.mustStartOver(error) {
                known = [:]; changeToken = nil; zoneReady = false
                try await ensureZone()
                try await readChanges()
            }
            return known.map { CloudRecord(id: $0.key, u: $0.value.u, deleted: $0.value.deleted) }
        }
    }

    private static func mustStartOver(_ error: CKError) -> Bool {
        error.code == .changeTokenExpired || error.code == .zoneNotFound || error.code == .userDeletedZone
    }

    private func readChanges() async throws {
        var more = true
        while more {
            let changes = try await database.recordZoneChanges(inZoneWith: zoneID, since: changeToken, desiredKeys: ["u", "deleted"])
            for (id, result) in changes.modificationResultsByID {
                let record = try result.get().record
                known[id.recordName] = (Self.version(record), Self.isDeleted(record))
            }
            for deletion in changes.deletions { known[deletion.recordID.recordName] = nil }
            changeToken = changes.changeToken
            more = changes.moreComing
        }
    }

    private static func version(_ record: CKRecord) -> Int64 { (record["u"] as? NSNumber)?.int64Value ?? 0 }
    private static func isDeleted(_ record: CKRecord) -> Bool { (record["deleted"] as? NSNumber)?.boolValue ?? false }

    func records(_ ids: [String]) async throws -> [CloudRecord] {
        try await translating {
            try await ensureZone()
            var found: [CloudRecord] = []
            var start = 0
            while start < ids.count {
                let chunk = ids[start..<min(start + 200, ids.count)].map { CKRecord.ID(recordName: $0, zoneID: zoneID) }
                start += 200
                for (id, result) in try await database.records(for: Array(chunk)) {
                    do {
                        let record = try result.get()
                        let deleted = Self.isDeleted(record)
                        var data: Data?
                        if !deleted, let file = (record["data"] as? CKAsset)?.fileURL { data = try Data(contentsOf: file) }
                        found.append(CloudRecord(id: id.recordName, u: Self.version(record), deleted: deleted, data: data, tag: record))
                    } catch let error as CKError where error.code == .unknownItem {
                        continue
                    }
                }
            }
            return found
        }
    }

    func save(_ records: [CloudRecord]) async throws -> Set<String> {
        try await translating {
            try await ensureZone()
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent("icloud-\(UUID().uuidString)", isDirectory: true)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            defer { try? FileManager.default.removeItem(at: folder) }

            let outgoing = try records.map { item -> CKRecord in
                let record = (item.tag as? CKRecord) ?? CKRecord(recordType: "Doc", recordID: recordID(item.id))
                record["u"] = NSNumber(value: item.u)
                record["deleted"] = NSNumber(value: item.deleted)
                if let data = item.data {
                    // il contenuto va in un allegato: una partita con le foto può superare il limite di un campo
                    let file = folder.appendingPathComponent(item.id)
                    try data.write(to: file)
                    record["data"] = CKAsset(fileURL: file)
                } else {
                    record["data"] = nil
                }
                return record
            }
            var refused: Set<String> = []
            var start = 0
            while start < outgoing.count {
                let chunk = Array(outgoing[start..<min(start + 100, outgoing.count)])
                start += 100
                let result = try await database.modifyRecords(saving: chunk, deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: false)
                for (id, outcome) in result.saveResults {
                    do { _ = try outcome.get() } catch let error as CKError where error.code == .serverRecordChanged {
                        refused.insert(id.recordName)
                    }
                }
            }
            return refused
        }
    }

    /// Gli errori di CloudKit detti nei termini che il motore conosce.
    private func translating<T>(_ work: () async throws -> T) async throws -> T {
        do { return try await work() } catch let error as CKError {
            switch error.code {
            case .networkUnavailable, .networkFailure: throw CloudStoreError.offline
            case .quotaExceeded: throw CloudStoreError.full
            case .notAuthenticated, .managedAccountRestricted, .permissionFailure: throw CloudStoreError.unavailable
            case .serviceUnavailable, .requestRateLimited, .zoneBusy, .accountTemporarilyUnavailable: throw CloudStoreError.busy
            default: throw error
            }
        }
    }
}

/// L'account iCloud del dispositivo. Nell'app non si accede con email o password.
enum CloudAccount {
    enum State: Equatable {
        case notIncluded        // versione compilata senza iCloud
        case signedOut          // nessun account iCloud sul dispositivo, o iCloud non permesso
        case ready(String)      // identificativo opaco dell'account
        case unknown            // non si riesce a saperlo adesso
    }

    /// Vero solo se l'app è compilata con il permesso iCloud: senza, toccare CloudKit fa chiudere l'app.
    static var included: Bool { (Bundle.main.object(forInfoDictionaryKey: "UltimateICloud") as? String) == "YES" }

    static func state() async -> State {
        guard included else { return .notIncluded }
        do {
            let container = CKContainer.default()
            switch try await container.accountStatus() {
            case .available: return .ready(try await container.userRecordID().recordName)
            case .noAccount, .restricted: return .signedOut
            default: return .unknown
            }
        } catch {
            return .unknown
        }
    }
}

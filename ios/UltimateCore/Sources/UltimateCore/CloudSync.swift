import Foundation

/// Un documento com'è su iCloud: la rosa oppure una partita, con la sua versione.
public struct CloudRecord {
    public var id: String
    public var u: Int64
    public var deleted: Bool
    /// Il contenuto in JSON; `nil` se il documento è eliminato o se non è stato chiesto.
    public var data: Data?
    /// Ciò che serve al deposito per scrivere «solo se nel frattempo non è cambiato» (su iCloud: il record letto).
    public var tag: AnyObject?
    public init(id: String, u: Int64, deleted: Bool = false, data: Data? = nil, tag: AnyObject? = nil) {
        self.id = id; self.u = u; self.deleted = deleted; self.data = data; self.tag = tag
    }
}

public enum CloudStoreError: Error, Equatable {
    case offline      // senza rete
    case unavailable  // iCloud non accessibile
    case busy         // riprovare più tardi
    case full         // spazio iCloud esaurito
}

/// Il deposito dei documenti. L'app lo realizza con CloudKit, le prove in memoria.
public protocol CloudStore: AnyObject {
    /// Tutti i documenti, senza contenuto.
    func index() async throws -> [CloudRecord]
    /// I documenti richiesti, con il contenuto; quelli che non esistono non compaiono.
    func records(_ ids: [String]) async throws -> [CloudRecord]
    /// Scrive ogni documento solo se è ancora quello letto (`tag`; `nil` = non deve esistere).
    /// Restituisce gli id NON scritti perché cambiati nel frattempo.
    func save(_ records: [CloudRecord]) async throws -> Set<String>
}

/// Risponde al motore di sincronizzazione della PWA come risponderebbe il suo servizio online, usando iCloud.
/// Le regole sono quelle di `docs/supabase/schema.sql`: una scrittura passa solo se la versione è più alta e
/// se online c'è ancora quella che il dispositivo conosceva (`base`). Così i conflitti li gestisce il motore.
public final class CloudGateway {
    /// Indirizzo interno: non esiste in rete e non viene mai contattato.
    public static let host = "icloud.ultimate.invalid"

    private let store: CloudStore
    public var onFull: (() -> Void)?

    public init(store: CloudStore) { self.store = store }

    /// `nil` = senza rete.
    public func handle(_ request: HTTPRequest) async -> HTTPResponse? {
        let parts = URLComponents(url: request.url, resolvingAgainstBaseURL: false)
        let path = parts?.path ?? ""
        do {
            switch (request.method, path) {
            case ("GET", "/rest/v1/docs"): return try await list(parts?.queryItems ?? [])
            case ("POST", "/rest/v1/rpc/put_docs"): return try await put(request.body)
            case ("POST", "/auth/v1/logout"): return HTTPResponse(status: 204, body: "")
            default: return Self.failure(404, "non trovato")
            }
        } catch CloudStoreError.offline {
            return nil
        } catch CloudStoreError.full {
            onFull?()
            return Self.failure(507, "spazio esaurito")
        } catch CloudStoreError.unavailable, CloudStoreError.busy {
            return Self.failure(503, "non disponibile")
        } catch {
            return Self.failure(500, "errore")
        }
    }

    private static func failure(_ status: Int, _ message: String) -> HTTPResponse {
        HTTPResponse(status: status, body: "{\"message\":\"\(message)\"}")
    }

    private static func isValid(_ id: String) -> Bool {
        if id == "roster" { return true }
        let rest = id.dropFirst(2)
        return id.hasPrefix("g_") && (1...64).contains(rest.count)
            && rest.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "_" || $0 == "-") }
    }

    private static func json(_ object: Any) throws -> HTTPResponse {
        let data = try JSONSerialization.data(withJSONObject: object)
        return HTTPResponse(status: 200, body: String(decoding: data, as: UTF8.self))
    }

    private func list(_ query: [URLQueryItem]) async throws -> HTTPResponse {
        func value(_ name: String) -> String? { query.first { $0.name == name }?.value }
        let columns = Set((value("select") ?? "id,u,deleted").split(separator: ",").map(String.init))
        var wanted: [String]?
        if let filter = value("id"), filter.hasPrefix("in.("), filter.hasSuffix(")") {
            wanted = filter.dropFirst(4).dropLast().split(separator: ",").map(String.init).filter(Self.isValid)
        }
        var records: [CloudRecord]
        if let wanted, columns.contains("data") { records = try await store.records(wanted) }
        else {
            records = try await store.index()
            if let wanted { let set = Set(wanted); records = records.filter { set.contains($0.id) } }
        }
        records.sort { $0.id < $1.id }
        let offset = max(0, value("offset").flatMap(Int.init) ?? 0)
        let limit = min(1000, max(0, value("limit").flatMap(Int.init) ?? 1000))
        let rows: [[String: Any]] = records.dropFirst(offset).prefix(limit).map { record in
            var row: [String: Any] = ["id": record.id, "u": record.u, "deleted": record.deleted]
            if columns.contains("data") {
                row["data"] = record.data.flatMap { try? JSONSerialization.jsonObject(with: $0) } ?? NSNull()
            }
            return row
        }
        return try Self.json(rows)
    }

    private func put(_ body: Data?) async throws -> HTTPResponse {
        guard let body, let root = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
              let docs = root["p_docs"] as? [[String: Any]], docs.count <= 200 else { return Self.failure(400, "richiesta non valida") }
        var incoming: [(record: CloudRecord, base: Int64?)] = []
        for doc in docs {
            guard let id = doc["id"] as? String, Self.isValid(id), let u = (doc["u"] as? NSNumber)?.int64Value else {
                return Self.failure(400, "documento non valido")
            }
            let deleted = (doc["deleted"] as? Bool) ?? false
            var data: Data?
            if !deleted {
                guard let content = doc["data"], JSONSerialization.isValidJSONObject(content) else { return Self.failure(400, "documento senza contenuto") }
                data = try JSONSerialization.data(withJSONObject: content)
            }
            incoming.append((CloudRecord(id: id, u: u, deleted: deleted, data: data), (doc["base"] as? NSNumber)?.int64Value))
        }
        var current: [String: CloudRecord] = [:]
        for record in try await store.records(incoming.map { $0.record.id }) { current[record.id] = record }

        var writes: [CloudRecord] = []
        var refused: [String: Int64] = [:]
        for (record, base) in incoming {
            guard let old = current[record.id] else { writes.append(record); continue }
            if old.u < record.u && (base == nil || old.u == base) {
                var next = record
                next.tag = old.tag
                writes.append(next)
            } else {
                refused[record.id] = old.u
            }
        }
        let changed = writes.isEmpty ? [] : try await store.save(writes)
        if !changed.isEmpty {
            for record in try await store.records(Array(changed)) { refused[record.id] = record.u }
            for id in changed where refused[id] == nil { refused[id] = 0 }
        }
        return try Self.json(incoming.map { item -> [String: Any] in
            if let u = refused[item.record.id] { return ["id": item.record.id, "u": u, "ok": false] }
            return ["id": item.record.id, "u": item.record.u, "ok": true]
        })
    }
}

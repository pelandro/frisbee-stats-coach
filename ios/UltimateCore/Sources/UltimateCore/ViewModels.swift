import Foundation

/// Ciò che il motore dice di disegnare. I nomi dei campi sono quelli di `ios/engine/src/views/`.
public struct ViewSnapshot: Decodable, Equatable {
    public let name: String            // "home" | "live" | "document"
    public let tab: String
    public let tabs: [ActionItem]
    public let inGame: Bool
    public let form: Bool
    public let modal: Modal?
    public let blocks: [Block]
    public let notices: [Block]?
    public let header: GameHeader?
    public let home: HomeModel?
    public let live: LiveModel?
    public let keepAwake: Bool?
    public let reducedEffects: Bool?
    public let highContrast: Bool?
    public let textSize: Int?          // 0 normale · 1 grande · 2 molto grande
    public let activity: GameActivity?
}

/// La partita in corso ridotta a ciò che va sul blocco schermo e nel promemoria.
public struct GameActivity: Decodable, Equatable {
    public let id: String
    public let name: String
    public let us: Int
    public let them: Int
    public let status: String          // «Meta 7 · Attacco»
    public let possession: String      // «Disco nostro», «Pull»…
    public let startedAt: Double?      // millisecondi dal 1970
    public let pointStartedAt: Double?
}

public struct GameHeader: Decodable, Equatable {
    public let name: String
    public let us: Int
    public let them: Int
    public let info: [String]
    public let status: String
    public init(name: String, us: Int, them: Int, info: [String], status: String) {
        self.name = name; self.us = us; self.them = them; self.info = info; self.status = status
    }
}

/// Un'azione della PWA, pronta per diventare un tasto.
public struct ActionItem: Decodable, Equatable {
    public let a: String
    public let v: String?
    public let i: Int?
    public let r: String?
    public let label: String
    public let hint: String?
    public let on: Bool?
    public let off: Bool?
    public let why: String?
    public let primary: Bool?
    public let destructive: Bool?
    public let detail: String?         // spiegazione sotto il titolo
    public let image: String?          // foto (data URL) dentro il tasto
    public let toggle: Bool?           // è un interruttore

    public var isOn: Bool { on ?? false }
    public var isOff: Bool { off ?? false }
}

public struct Modal: Decodable, Equatable {
    public let title: String
    /// Azione che chiude il pannello toccando fuori (nil = il pannello chiede una scelta).
    public let dismiss: String?
    public let blocks: [Block]
}

public struct BlockCell: Decodable, Equatable {
    public let s: String
    public let action: ActionItem?
}
public struct BlockRow: Decodable, Equatable {
    public let head: Bool
    public let cells: [BlockCell]
    public let action: ActionItem?
}
public struct FieldBlock: Decodable, Equatable {
    public let id: String
    public let kind: String
    public let label: String
    public let placeholder: String
    public let value: String
}

public indirect enum Block: Decodable, Equatable {
    case heading(String)
    case text(String)
    case buttons(style: String, items: [ActionItem])
    case field(FieldBlock)
    case table([BlockRow])
    case card([Block])
    case drawing(Drawing)

    private enum Keys: String, CodingKey { case t, s, style, items, rows, blocks }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        switch try c.decode(String.self, forKey: .t) {
        case "heading": self = .heading(try c.decode(String.self, forKey: .s))
        case "text": self = .text(try c.decode(String.self, forKey: .s))
        case "buttons": self = .buttons(style: try c.decode(String.self, forKey: .style), items: try c.decode([ActionItem].self, forKey: .items))
        case "field": self = .field(try FieldBlock(from: decoder))
        case "table": self = .table(try c.decode([BlockRow].self, forKey: .rows))
        case "card": self = .card(try c.decode([Block].self, forKey: .blocks))
        case "drawing": self = .drawing(try Drawing(from: decoder))
        case let other: throw DecodingError.dataCorruptedError(forKey: .t, in: c, debugDescription: "blocco sconosciuto: \(other)")
        }
    }
}

public struct GameSummary: Decodable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let mixed: Bool
    public let us: Int
    public let them: Int
    public let status: String          // ready | incomplete | empty | live | won | lost
    public let statusLabel: String
    public let meta: [String]
    public let duration: String?
    public let point: Int?
    public let running: Bool?
    public let others: Int?
    public let open: ActionItem?
    public let remove: ActionItem?
}
public struct EventSummary: Decodable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let record: String
    public let games: Int?
    public let open: ActionItem?
}
public struct HomeModel: Decodable, Equatable {
    public struct Welcome: Decodable, Equatable {
        public let title: String
        public let action: ActionItem
    }
    public let status: String
    public let statusBad: Bool
    public let account: String?
    public let live: GameSummary?
    public let welcome: Welcome?
    public let create: ActionItem?
    public let newEvent: ActionItem
    public let events: [EventSummary]
    public let games: [GameSummary]
    public let importPDF: ActionItem
    public let empty: Bool
    public let players: Int
}

public struct LiveModel: Decodable, Equatable {
    public struct Timeouts: Decodable, Equatable {
        public let buttons: [ActionItem]
        public let taken: [String]
        public let undo: ActionItem?
    }
    public struct Player: Decodable, Equatable, Identifiable {
        public let id: String
        public let name: String
        public let num: Int?
        public let role: String?
        public let played: Int
        public let selected: Bool
        public let dimmed: Bool
    }
    public struct LineSection: Decodable, Equatable {
        public let title: String
        public let players: [Player]
    }
    public struct Ready: Decodable, Equatable {
        public let ok: Bool
        public let title: String
        public let detail: String
    }
    public struct Setup: Decodable, Equatable {
        public let number: Int
        public let capReached: Bool
        public let cap: Int
        public let note: String?
        public let types: [ActionItem]
        public let half: ActionItem?
        public let ready: Ready?
        public let selected: Int
        public let need: Int
        public let message: String?
        public let quick: [ActionItem]
        public let mixed: [Block]
        public let sections: [LineSection]
        public let start: ActionItem
    }
    public struct PointEvent: Decodable, Equatable {
        public let index: Int
        public let text: String
        public let edit: ActionItem?
    }
    public struct OnField: Decodable, Equatable, Identifiable {
        public let id: String
        public let name: String
        public let injured: Bool
        public let stars: Int
        public let skulls: Int
        public let turnovers: Int
        public let action: ActionItem
    }
    public struct Point: Decodable, Equatable {
        public let number: Int
        public let type: String
        public let possession: String  // pull | us | them
        public let turnovers: Int
        public let advanced: Bool
        public let panel: [Block]
        public let zone: String
        public let zoneButtons: [ActionItem]
        public let pull: ActionItem?
        public let main: [ActionItem]
        public let extra: [ActionItem]
        public let events: [PointEvent]
        public let players: [OnField]
        public let startedAt: Double?
    }

    public let open: Bool
    public let id: String?
    public let name: String?
    public let info: [String]?
    public let us: Int?
    public let them: Int?
    public let cap: Int?
    public let status: String?
    public let startedAt: Double?
    public let duration: String?
    public let pointDuration: String?
    public let finished: Bool?
    public let phase: String?          // setup | point | finished
    public let timeouts: Timeouts?
    public let undo: ActionItem?
    public let setup: Setup?
    public let point: Point?
    public let recap: [Block]?
    public let end: ActionItem?
    public let editLast: ActionItem?
    public let issues: Int?
}

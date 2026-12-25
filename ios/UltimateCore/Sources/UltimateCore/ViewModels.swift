import Foundation

/// Ciò che il motore dice di disegnare. I nomi dei campi sono quelli di `ios/engine/src/views/`.
public struct ViewSnapshot: Decodable, Equatable {
    public let name: String            // "home" | "live" | "document"
    public let tab: String
    public let tabs: [ActionItem]
    public let inGame: Bool
    public let form: Bool
    /// «‹ Indietro» o «Annulla» della schermata: sta nella barra di iOS.
    public let back: ActionItem?
    /// «Modifica» / «Fine» della squadra.
    public let edit: ActionItem?
    public let editing: Bool?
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
    public let side: String?           // us · them · pull · line (si sta scegliendo la linea)
    public let attack: Bool?           // la meta in corso è partita in attacco
    public let cap: Int?               // a quanto si gioca
    public let timeoutEnd: Double?     // fine del timeout in corso
    public let last: String?           // com'è finita l'ultima meta: «Goal #5, assist #6», «Meta subita»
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
    /// Come si presenta: big · small · link · alt · stick (sempre a portata di pollice) · tool (icona con nome).
    public let look: String?
    public let icon: String?           // nome dell'icona della PWA
    public let glyph: String?          // il segno mostrato quando l'etichetta è solo una descrizione («−», «✏»)
    public let dot: String?            // colore del pallino (mappe del campo)
    public let state: String?          // now · next · dim

    public var isOn: Bool { on ?? false }
    public var isOff: Bool { off ?? false }
}

public struct Modal: Decodable, Equatable {
    public let title: String
    public let kind: String?           // sheet · confirm · help · form · report
    /// Che cosa si sta registrando, con il colore del tasto toccato: «🎯 Goal · 1 di 2» (goal · to · def · inj).
    public struct Tag: Decodable, Equatable {
        public let text: String
        public let kind: String
    }
    public let tag: Tag?
    /// Azione che chiude il pannello toccando fuori (nil = il pannello chiede una scelta).
    public let dismiss: String?
    public let value: String?
    public let blocks: [Block]
}

/// Un pezzo di testo in grassetto o colorato (`c`: win · loss · live · mu).
public struct TextRun: Decodable, Equatable {
    public let s: String
    public let b: Bool?
    public let c: String?
}
public struct TextBlock: Decodable, Equatable {
    public let s: String
    public let runs: [TextRun]?
    public let tone: String?           // mu · loss · body · status
}
public struct HeadingBlock: Decodable, Equatable {
    public struct Pill: Decodable, Equatable {
        public let s: String
        public let tone: String?       // us · them
    }
    public let s: String
    public let level: Int              // 1 titolo · 2 sezione · 3 titolo di un riquadro · 4 etichetta
    public let id: String?
    public let detail: String?
    public let trailing: String?
    public let pill: Pill?
    public let action: ActionItem?
}

public struct BlockCell: Decodable, Equatable {
    public let s: String
    public let sub: String?
    public let action: ActionItem?
    public let bold: Bool?
    public let best: Bool?
    public let sorted: Bool?
    public let mu: Bool?
    public let span: Int?
}
public struct BlockRow: Decodable, Equatable {
    public let head: Bool
    public let cells: [BlockCell]
    public let action: ActionItem?
}
public struct TableBlock: Decodable, Equatable {
    public let style: String           // players · groups · compare
    public let rows: [BlockRow]
}
public struct FieldBlock: Decodable, Equatable {
    public let id: String
    public let kind: String
    public let label: String
    public let placeholder: String
    public let value: String
    public let bad: Bool?
}
public struct CardBlock: Decodable, Equatable {
    public let tone: String?           // win · warn · loss
    public let blocks: [Block]
}
/// Un titolo che si apre e si chiude con dentro il suo contenuto.
public struct SectionBlock: Decodable, Equatable {
    public let style: String           // card · plain · legend
    public let title: String
    public let detail: String?
    public let open: Bool
    public let id: String?
    public let action: ActionItem
    public let blocks: [Block]
}
public struct TileItem: Decodable, Equatable {
    public let label: String
    public let value: String
    public let sub: String?
    public let on: Bool?
    public let kind: String?           // di che si parla: ok (riuscito) · to (turnover) · df (difesa); assente = neutro
    public init(label: String, value: String, sub: String?, on: Bool? = nil, kind: String? = nil) {
        self.label = label; self.value = value; self.sub = sub; self.on = on; self.kind = kind
    }
}
public struct TilesBlock: Decodable, Equatable {
    public let style: String           // big · mini
    public let columns: Int?
    public let items: [TileItem]
    public init(style: String, columns: Int?, items: [TileItem]) { self.style = style; self.columns = columns; self.items = items }
}
public struct PairItem: Decodable, Equatable {
    public let label: String
    public let text: String
    public let detail: String?
}
public struct ListItem: Decodable, Equatable {
    public let title: String
    public let detail: String?
    public let icon: String?
    public let color: String?
    public let trailing: String?
    public let action: ActionItem
}
public struct StepperBlock: Decodable, Equatable {
    public let label: String
    public let value: String
    public let detail: String?
    public let minus: ActionItem
    public let plus: ActionItem
}
/// Un totale diviso nelle sue parti: una barra sola e, sotto, il numero di ogni parte.
public struct SplitBlock: Decodable, Equatable {
    public struct Part: Decodable, Equatable {
        public let label: String
        public let value: Int
        public let kind: String        // g riuscito · h riuscito dopo un errore · l perso · w occasione mancata · n neutro
    }
    public let title: String
    public let value: String           // la percentuale, in grande
    public let sub: String             // «hold · 5 su 8»
    public let label: String           // tutto a parole, per VoiceOver
    public let parts: [Part]
    public let mark: Double?           // la tacca di riferimento, da 0 a 1
    public let note: String?           // che cosa dice la tacca
    public var total: Int { parts.reduce(0) { $0 + $1.value } }
}
/// Una riga di un confronto: nome, numero e barra. Le barre partono tutte dallo stesso punto.
public struct BarItem: Decodable, Equatable {
    public let label: String
    public let value: String
    public let sub: String?
    public let frac: Double            // lunghezza, da 0 a 1
    public let mark: Double?
    public let kind: String
}
/// Un termine del conto Goal + Assist + Difese − Turnover = +/−.
public struct EquationItem: Decodable, Equatable {
    public let value: String
    public let label: String
    public let sign: String?           // il segno che lo precede
    public let total: Bool?
}
/// Una meta della cronologia: chiusa è una riga, aperta mostra gli eventi e chi era in campo.
public struct RecapItem: Decodable, Equatable {
    public let number: String
    public let tag: String
    public let tone: String            // win · loss · live
    public let strong: Bool            // break fatto o subito
    public let open: Bool
    public let toggle: ActionItem
    public let info: String
    public let events: [String]
    public let extra: String?
    public let score: String?
    public let warning: Bool?
    public let chips: [ActionItem]
    public let edit: ActionItem?
}
public struct BannerBlock: Decodable, Equatable {
    public let title: String
    public let score: String
    public let info: String
    public let won: Bool
    public let drawn: Bool?
}
public struct ChoiceGroup: Decodable, Equatable {
    public let items: [ActionItem]
    public let own: Bool?              // diverso dal valore predefinito
}
public struct PlayerBlock: Decodable, Equatable {
    public let name: String
    public let initial: String
    public let summary: String?
    public let duplicate: Bool?
    public let open: ActionItem?
    public let photo: ActionItem?
    public let num: FieldBlock?
    public let field: FieldBlock?
    public let groups: [ChoiceGroup]
    public let remove: ActionItem?
}
public struct EntryBlock: Decodable, Equatable {
    public let s: String
    public let runs: [TextRun]?
    public let detail: String?
    public let actions: [ActionItem]?
    public let remove: ActionItem?
}
public struct EmptyBlock: Decodable, Equatable {
    public struct Step: Decodable, Equatable {
        public let n: String
        public let title: String
        public let text: String
        public let done: Bool?
    }
    public let title: String
    public let text: String
    public let icon: String?
    public let card: Bool
    public let steps: [Step]
    public let items: [ActionItem]
}
public struct StepsBlock: Decodable, Equatable {
    public struct Step: Decodable, Equatable {
        public let n: String
        public let time: String
        public let kind: String?
        public let action: ActionItem
    }
    public struct Group: Decodable, Equatable {
        public let title: String
        public let items: [Step]
    }
    public let groups: [Group]
}
public struct ZonesBlock: Decodable, Equatable {
    public struct Zone: Decodable, Equatable {
        public let label: String
        public let value: String
        public let kind: String        // zd · zm · za
        public let weight: Double
    }
    public let label: String
    public let items: [Zone]
}
public struct ScaleBlock: Decodable, Equatable {
    public let from: String
    public let to: String
    public let steps: [Double]
    public let note: String?
    public let dot: String?
}
public struct LegendItem: Decodable, Equatable {
    public let label: String
    public let color: String
}
public struct HelpBlock: Decodable, Equatable {
    public let title: String
    public let text: String
    public let icon: String?
}
public struct HeroBlock: Decodable, Equatable {
    public let name: String
    public let sub: String
    public let number: String
    public let photo: ActionItem?
    public let remove: ActionItem?
}
/// I componenti di una schermata, come li descrive `ios/engine/src/views/document.js`.
public indirect enum Block: Decodable, Equatable {
    case heading(HeadingBlock)
    case text(TextBlock)
    case buttons(style: String, items: [ActionItem])
    case groups([ChoiceGroup])
    case field(FieldBlock)
    case row([Block])
    case table(TableBlock)
    case card(CardBlock)
    case section(SectionBlock)
    case drawing(Drawing)
    case tiles(TilesBlock)
    case pairs([PairItem])
    case list([ListItem])
    case stepper(StepperBlock)
    case split(SplitBlock)
    case bars([BarItem])
    case equation([EquationItem])
    case recaps([RecapItem])
    case banner(BannerBlock)
    case player(PlayerBlock)
    case entry(EntryBlock)
    case empty(EmptyBlock)
    case steps(StepsBlock)
    case zones(ZonesBlock)
    case scale(ScaleBlock)
    case legend([LegendItem])
    case help(HelpBlock)
    case hero(HeroBlock)
    case game(GameSummary)
    case pinned(GameSummary)
    case progress(Double)
    case divider

    private enum Keys: String, CodingKey { case t, style, items, groups, blocks, game, value }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        switch try c.decode(String.self, forKey: .t) {
        case "heading": self = .heading(try HeadingBlock(from: decoder))
        case "text": self = .text(try TextBlock(from: decoder))
        case "buttons": self = .buttons(style: try c.decode(String.self, forKey: .style), items: try c.decode([ActionItem].self, forKey: .items))
        case "groups": self = .groups(try c.decode([ChoiceGroup].self, forKey: .groups))
        case "field": self = .field(try FieldBlock(from: decoder))
        case "row": self = .row(try c.decode([Block].self, forKey: .blocks))
        case "table": self = .table(try TableBlock(from: decoder))
        case "card": self = .card(try CardBlock(from: decoder))
        case "section": self = .section(try SectionBlock(from: decoder))
        case "drawing": self = .drawing(try Drawing(from: decoder))
        case "tiles": self = .tiles(try TilesBlock(from: decoder))
        case "kv": self = .pairs(try c.decode([PairItem].self, forKey: .items))
        case "list": self = .list(try c.decode([ListItem].self, forKey: .items))
        case "stepper": self = .stepper(try StepperBlock(from: decoder))
        case "split": self = .split(try SplitBlock(from: decoder))
        case "bars": self = .bars(try c.decode([BarItem].self, forKey: .items))
        case "equation": self = .equation(try c.decode([EquationItem].self, forKey: .items))
        case "recaps": self = .recaps(try c.decode([RecapItem].self, forKey: .items))
        case "banner": self = .banner(try BannerBlock(from: decoder))
        case "player": self = .player(try PlayerBlock(from: decoder))
        case "entry": self = .entry(try EntryBlock(from: decoder))
        case "empty": self = .empty(try EmptyBlock(from: decoder))
        case "steps": self = .steps(try StepsBlock(from: decoder))
        case "zones": self = .zones(try ZonesBlock(from: decoder))
        case "scale": self = .scale(try ScaleBlock(from: decoder))
        case "legend": self = .legend(try c.decode([LegendItem].self, forKey: .items))
        case "help": self = .help(try HelpBlock(from: decoder))
        case "hero": self = .hero(try HeroBlock(from: decoder))
        case "game": self = .game(try c.decode(GameSummary.self, forKey: .game))
        case "pinned": self = .pinned(try c.decode(GameSummary.self, forKey: .game))
        case "progress": self = .progress(try c.decode(Double.self, forKey: .value))
        case "divider": self = .divider
        case let other: throw DecodingError.dataCorruptedError(forKey: .t, in: c, debugDescription: "blocco sconosciuto: \(other)")
        }
    }

    /// I blocchi contenuti, a qualunque profondità sotto questo.
    public var children: [Block] {
        switch self {
        case .card(let card): return card.blocks
        case .section(let section): return section.blocks
        case .row(let blocks): return blocks
        default: return []
        }
    }
}

public struct GameSummary: Decodable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let mixed: Bool
    public let us: Int
    public let them: Int
    public let status: String          // ready | incomplete | empty | live | won | lost | drawn
    public let statusLabel: String
    public let meta: [String]
    public let points: String?         // «14 mete»
    public let duration: String?
    public let startedAt: Double?      // partita aperta: la durata scorre da sola
    public let point: Int?
    public let running: Bool?
    public let others: Int?
    public let now: GameActivity?      // la partita in corso: disco, obiettivo, ultima meta
    public let open: ActionItem?
    public let remove: ActionItem?
    public let detach: ActionItem?     // «Togli dall’evento»
}
public struct EventSummary: Decodable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let record: String
    public let color: String?
    public let tags: [String]?
    public let games: Int?
    public let open: ActionItem?
}
public struct HomeModel: Decodable, Equatable {
    public struct Welcome: Decodable, Equatable {
        public let title: String
        public let ready: Bool?
        public let action: ActionItem
    }
    public let status: String
    public let statusBad: Bool
    public let account: String?
    /// Come sta andando: vinte e perse, con le ultime partite (w · l · d), dalla più vecchia.
    public struct Season: Decodable, Equatable {
        public let text: String
        public let form: [String]
    }
    public let live: GameSummary?
    public let season: Season?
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
    public struct Limit: Decodable, Equatable {
        public let label: String
        public let less: ActionItem
        public let more: ActionItem
    }
    public struct Timeouts: Decodable, Equatable {
        public let limit: Limit?         // quanti ne ha ogni squadra: si cambia anche a partita iniziata
        public let buttons: [ActionItem]
        public let taken: [String]
        public let undo: ActionItem?
        public let countdown: Countdown? // il conto dopo un timeout (nil = nessuno)
    }
    /// Gli estremi in millisecondi: il tempo lo fa scorrere iOS.
    public struct Countdown: Decodable, Equatable {
        public let label: String
        public let start: Double
        public let end: Double
        public let less: ActionItem
        public let more: ActionItem
        public let close: ActionItem
    }
    public struct Player: Decodable, Equatable, Identifiable {
        public let id: String
        public let name: String
        public let num: Int?
        public let role: String?
        public let played: Int
        public let fresh: String?        // «3 di fila», «fuori da 2» (assente prima della seconda meta)
        public let tired: Bool?          // da tre mete di fila in campo
        public let selected: Bool
        public let dimmed: Bool
    }
    public struct LineSection: Decodable, Equatable {
        public let title: String
        public let line: String?       // O · D · N (senza linea)
        public let players: [Player]
    }
    /// Le quote del Mixed in una riga, quando la maggioranza è già decisa.
    public struct Ratio: Decodable, Equatable {
        public struct Part: Decodable, Equatable {
            public let label: String
            public let ok: Bool
        }
        public let majority: String
        public let parts: [Part]
    }
    /// Riga chiusa con i numeri della partita: `rows` c'è solo quando è aperta.
    public struct QuickNumbers: Decodable, Equatable {
        public struct Row: Decodable, Equatable {
            public let label: String
            public let value: String
            public let note: String?
            public let kind: String?
        }
        public let summary: String
        public let open: Bool
        public let toggle: ActionItem
        public let rows: [Row]
    }
    /// A quanto si gioca (e quando scatta l'half): si cambia durante la partita, anche con il time cap.
    public struct Target: Decodable, Equatable {
        public let summary: String
        public let open: Bool
        public let toggle: ActionItem
        public let steps: [Limit]
        public let caps: [ActionItem]
        public let note: String
    }
    public struct Ready: Decodable, Equatable {
        public let ok: Bool
        public let title: String
        public let detail: String
    }
    /// La guida sopra «Inizia meta»: come si parte, i posti pieni e vuoti, chi è scelto, le altre linee più in basso.
    public struct Guide: Decodable, Equatable {
        public struct Slot: Decodable, Equatable {
            public let label: String
            public let n: Int
            public let of: Int
        }
        public struct Group: Decodable, Equatable {
            public let label: String
            public let kind: String
            public let n: Int
            public let of: Int
            public let show: ActionItem   // porta al suo gruppo di giocatori («ls2»)
        }
        public let type: String        // O · D · vuoto = da scegliere
        public let slots: [Slot]
        public let names: [String]
        public let groups: [Group]
        public var full: Bool { slots.allSatisfy { $0.n == $0.of } }
    }
    public struct Setup: Decodable, Equatable {
        public let number: Int
        public let played: Int?
        public let capReached: Bool
        public let cap: Int
        public let title: String?        // «Meta 9 · Difesa»; assente alla prima meta, dove si sceglie come partire
        public let note: String?
        public let ratio: Ratio?
        public let types: [ActionItem]
        public let half: ActionItem?
        public let ready: Ready?
        public let selected: Int
        public let need: Int
        public let message: String?
        public let quick: [ActionItem]
        public let mixed: [Block]
        public let sections: [LineSection]
        public let guide: Guide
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
        public let hint: String         // che cosa si può segnare adesso
        public let advanced: Bool
        public let panel: [Block]
        public let zone: String
        public let zoneButtons: [ActionItem]
        public let pull: ActionItem?
        public let skip: ActionItem?     // il gioco è ripartito prima di segnare il pull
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
    public let quick: QuickNumbers?
    public let target: Target?
    public let setup: Setup?
    public let point: Point?
    public let recap: [Block]?
    public let end: ActionItem?
    public let editLast: ActionItem?
    public let issues: Int?
}

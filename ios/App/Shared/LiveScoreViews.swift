import SwiftUI

/// Il tabellone della partita in corso: lo stesso disegno sul blocco schermo, nella Dynamic Island e in cima a «Partite».
/// I colori dicono di chi è il disco: lime noi, corallo loro. Il punteggio si accende per chi è avanti.
struct LiveScore: Equatable {
    var name: String
    var us: Int
    var them: Int
    var status: String
    var possession: String
    var side: String?
    var attack: Bool?
    var cap: Int?
    var startedAt: Date?
    var timeoutEnd: Date?
    var last: String?

    /// Il timeout si mostra solo mentre scorre.
    var timeout: Date? { timeoutEnd.flatMap { $0 > Date() ? $0 : nil } }
    var tint: Color { side == "us" ? BoardLook.lime : side == "them" ? BoardLook.coral : .white }
    var symbol: String { side == "line" ? "person.2.fill" : "opticaldisc.fill" }
    var target: String? { cap.map { "Si gioca a \($0)" } }
}

enum BoardLook {
    static let ink = Color(red: 0.071, green: 0.075, blue: 0.094)
    static let lime = Color(red: 0.804, green: 0.949, blue: 0.290)
    static let limeInk = Color(red: 0.110, green: 0.145, blue: 0)
    static let green = Color(red: 0.204, green: 0.820, blue: 0.478)
    static let blue = Color(red: 0.184, green: 0.357, blue: 1)
    static let coral = Color(red: 1, green: 0.616, blue: 0.573)
    static let coralInk = Color(red: 0.29, green: 0.05, blue: 0.03)

    static func font(_ size: CGFloat, _ weight: String) -> Font { .custom("PlusJakartaSans-" + weight, fixedSize: size) }
}

/// Fondo scuro con due aloni: verde dalla nostra parte, blu (o corallo, se il disco è loro) dall'altra.
struct BoardBackground: View {
    var side: String?

    var body: some View {
        ZStack {
            BoardLook.ink
            LinearGradient(colors: [BoardLook.green.opacity(side == "them" ? 0.16 : 0.38), .clear], startPoint: .topLeading, endPoint: .center)
            LinearGradient(colors: [.clear, side == "them" ? BoardLook.coral.opacity(0.34) : BoardLook.blue.opacity(0.34)], startPoint: .center, endPoint: .bottomTrailing)
        }
    }
}

struct BoardNumber: View {
    let value: Int
    let ahead: Bool
    let ours: Bool
    var size: CGFloat = 46

    var body: some View {
        Text("\(value)").font(BoardLook.font(size, "Bold")).kerning(-size * 0.03).monospacedDigit()
            .foregroundColor(ahead ? (ours ? BoardLook.lime : BoardLook.coral) : .white)
            .contentTransition(.numericText())
            .lineLimit(1).fixedSize()
    }
}

/// Una squadra: chi è, quante ne ha fatte e quanto le manca per vincere.
struct BoardTeam: View {
    let score: LiveScore
    let ours: Bool
    var size: CGFloat = 46

    private var value: Int { ours ? score.us : score.them }
    private var other: Int { ours ? score.them : score.us }
    private var hasDisc: Bool { score.side == (ours ? "us" : "them") }

    var body: some View {
        VStack(alignment: ours ? .leading : .trailing, spacing: size > 36 ? 1 : -1) {
            HStack(spacing: 5) {
                if hasDisc && ours { disc }
                Text(ours ? "NOI" : "LORO").font(BoardLook.font(12, "Bold")).kerning(1).foregroundColor(.white.opacity(hasDisc ? 1 : 0.62))
                if hasDisc && !ours { disc }
            }
            BoardNumber(value: value, ahead: value > other, ours: ours, size: size)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(ours ? "Noi" : "Loro") \(value)\(hasDisc ? ", hanno il disco" : "")")
    }

    private var disc: some View {
        Image(systemName: "opticaldisc.fill").font(.system(size: 12, weight: .bold)).foregroundColor(score.tint)
    }
}

/// Quanto manca ai punti che servono per vincere: una barra per squadra, che si riempiono verso il centro.
struct BoardProgress: View {
    let score: LiveScore
    var height: CGFloat = 6

    var body: some View {
        if let cap = score.cap, cap > 0 {
            HStack(spacing: 5) {
                bar(CGFloat(min(score.us, cap)) / CGFloat(cap), BoardLook.lime, .leading)
                bar(CGFloat(min(score.them, cap)) / CGFloat(cap), BoardLook.coral, .trailing)
            }
            .frame(height: height)
            .accessibilityHidden(true)
        }
    }

    private func bar(_ part: CGFloat, _ color: Color, _ edge: Alignment) -> some View {
        GeometryReader { space in
            ZStack(alignment: edge) {
                Capsule().fill(.white.opacity(0.16))
                if part > 0 { Capsule().fill(color).frame(width: max(height, space.size.width * part)) }
            }
        }
    }
}

/// Di chi è il disco, o il conto del timeout: una capsula piena, che si legge anche da lontano.
struct BoardState: View {
    let score: LiveScore
    var size: CGFloat = 14

    var body: some View {
        HStack(spacing: 6) {
            if let end = score.timeout {
                Image(systemName: "pause.fill").font(.system(size: size - 3, weight: .bold))
                Text("Timeout")
                Text(timerInterval: min(Date(), end)...end, countsDown: true).monospacedDigit().frame(width: size * 2.6, alignment: .leading)
            } else {
                Image(systemName: score.symbol).font(.system(size: size - 1, weight: .bold))
                Text(score.possession)
            }
        }
        .font(BoardLook.font(size, "Bold")).lineLimit(1)
        .foregroundColor(ink)
        .padding(.horizontal, size * 0.85).padding(.vertical, size * 0.36)
        .background(fill, in: Capsule())
    }

    private var fill: Color {
        if score.timeout != nil { return .white }
        switch score.side {
        case "us"?: return BoardLook.lime
        case "them"?: return BoardLook.coral
        default: return .white.opacity(0.18)
        }
    }
    private var ink: Color {
        if score.timeout != nil { return BoardLook.ink }
        switch score.side {
        case "us"?: return BoardLook.limeInk
        case "them"?: return BoardLook.coralInk
        default: return .white
        }
    }
}

/// «→ Meta 7 · Attacco»: in attacco e in difesa con il loro segno.
struct BoardStatus: View {
    let score: LiveScore
    var size: CGFloat = 14

    var body: some View {
        HStack(spacing: 5) {
            if let attack = score.attack {
                Image(systemName: attack ? "arrow.right" : "shield.fill").font(.system(size: size - 3, weight: .bold))
                    .foregroundColor(attack ? BoardLook.green : Color(red: 0.55, green: 0.70, blue: 1))
            }
            Text(score.status).font(BoardLook.font(size, "SemiBold")).foregroundColor(.white.opacity(0.88)).lineLimit(1)
        }
    }
}

/// Il tempo di gioco, che scorre da solo.
struct BoardClock: View {
    let start: Date
    var size: CGFloat = 14

    var body: some View {
        // una partita ripresa il giorno dopo: il tempo dall'inizio non direbbe più niente
        if Date().timeIntervalSince(start) < 8 * 3600 { clock }
    }

    private var clock: some View {
        HStack(spacing: 4) {
            Image(systemName: "stopwatch").font(.system(size: size - 3, weight: .bold)).foregroundColor(.white.opacity(0.62))
            Text(timerInterval: start...start.addingTimeInterval(12 * 3600), countsDown: false)
                .font(BoardLook.font(size, "SemiBold")).monospacedDigit().foregroundColor(.white.opacity(0.88))
                .frame(maxWidth: size * 4.4, alignment: .leading)
        }
        .fixedSize()
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Tempo di gioco")
    }
}

/// Il blocco schermo: al massimo 160 punti di altezza, il punteggio domina.
struct LockScreenBoard: View {
    let score: LiveScore
    var stale = false

    var body: some View {
        VStack(spacing: 9) {
            HStack(spacing: 7) {
                Circle().fill(stale ? Color.gray : BoardLook.green).frame(width: 8, height: 8).accessibilityHidden(true)
                Text(score.name).font(BoardLook.font(15, "Bold")).lineLimit(1)
                Spacer(minLength: 8)
                if let start = score.startedAt, !stale { BoardClock(start: start) }
            }
            HStack(alignment: .center, spacing: 8) {
                BoardTeam(score: score, ours: true)
                Spacer(minLength: 0)
                VStack(spacing: 6) {
                    BoardStatus(score: score, size: 13)
                    BoardState(score: score)
                }
                .minimumScaleFactor(0.75)
                Spacer(minLength: 0)
                BoardTeam(score: score, ours: false)
            }
            BoardProgress(score: score)
            HStack(spacing: 6) {
                if stale { Text("Non aggiornato da un po’: apri l’app") }
                else {
                    Text(score.last.map { "Ultima meta: " + $0 } ?? "Si comincia!")
                    Spacer(minLength: 6)
                    if let target = score.target { Text(target) }
                }
            }
            .font(BoardLook.font(12.5, "Medium")).foregroundColor(.white.opacity(0.72)).lineLimit(1).minimumScaleFactor(0.8)
        }
        .foregroundColor(.white)
        .padding(.horizontal, 18).padding(.vertical, 13)
        .background(BoardBackground(side: score.side))
        .environment(\.colorScheme, .dark)
    }
}

/// Dynamic Island aperta: la fila in basso.
struct IslandBottom: View {
    let score: LiveScore

    var body: some View {
        VStack(spacing: 9) {
            BoardProgress(score: score, height: 5)
            HStack(spacing: 8) {
                BoardState(score: score, size: 13)
                Spacer(minLength: 4)
                Text(score.last ?? score.target ?? "").font(BoardLook.font(13, "Medium")).foregroundColor(.white.opacity(0.72)).lineLimit(1).minimumScaleFactor(0.8)
            }
        }
        .padding(.horizontal, 6).padding(.top, 4)
    }
}

/// Dynamic Island chiusa: il disco dalla parte di chi ce l'ha, poi il punteggio.
struct IslandSide: View {
    let score: LiveScore
    let ours: Bool

    var body: some View {
        HStack(spacing: 4) {
            if ours { icon }
            BoardNumber(value: ours ? score.us : score.them, ahead: ours ? score.us > score.them : score.them > score.us, ours: ours, size: 17)
            if !ours, score.side == "them" { icon }
        }
        .padding(ours ? .leading : .trailing, 4)
    }

    @ViewBuilder private var icon: some View {
        if ours && score.side == "them" {
            Text("NOI").font(BoardLook.font(10, "Bold")).foregroundColor(.white.opacity(0.62))
        } else {
            Image(systemName: score.timeout != nil ? "pause.fill" : score.symbol).font(.system(size: 13, weight: .bold)).foregroundColor(score.tint)
        }
    }
}

/// Quando c'è un'altra attività resta un cerchio: il punteggio, con l'anello del colore di chi ha il disco.
struct IslandMinimal: View {
    let score: LiveScore

    var body: some View {
        Text("\(score.us)-\(score.them)").font(BoardLook.font(11, "Bold")).monospacedDigit().foregroundColor(score.tint).lineLimit(1).minimumScaleFactor(0.55)
    }
}

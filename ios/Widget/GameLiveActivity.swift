import ActivityKit
import SwiftUI
import WidgetKit

@main
struct UltimateWidgets: WidgetBundle {
    var body: some Widget { GameLiveActivity() }
}

struct GameLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GameActivityAttributes.self) { context in
            LockScreenScore(name: context.attributes.gameName, state: context.state, stale: context.isStale)
                .padding(.horizontal, 18).padding(.vertical, 14)
                .activityBackgroundTint(Look.ink)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Score(label: "NOI", value: context.state.us, ahead: context.state.us > context.state.them).padding(.leading, 14).padding(.top, 6) }
                DynamicIslandExpandedRegion(.trailing) { Score(label: "LORO", value: context.state.them, ahead: context.state.them > context.state.us).padding(.trailing, 14).padding(.top, 6) }
                DynamicIslandExpandedRegion(.bottom) {
                    Text("\(context.state.status) · \(context.state.possession)").font(Look.font(14, "SemiBold")).lineLimit(1)
                }
            } compactLeading: {
                Text("\(context.state.us)").font(Look.font(17, "Bold")).monospacedDigit().foregroundColor(Look.lime).padding(.leading, 5)
            } compactTrailing: {
                Text("\(context.state.them)").font(Look.font(17, "Bold")).monospacedDigit().padding(.trailing, 5)
            } minimal: {
                Text("\(context.state.us)-\(context.state.them)").font(.caption2.monospacedDigit()).minimumScaleFactor(0.6)
            }
        }
    }
}

/// Gli stessi colori e lo stesso carattere dell'app.
private enum Look {
    static let ink = Color(red: 0.071, green: 0.075, blue: 0.094)
    static let lime = Color(red: 0.804, green: 0.949, blue: 0.290)
    static let green = Color(red: 0.204, green: 0.820, blue: 0.478)
    static func font(_ size: CGFloat, _ weight: String) -> Font { .custom("PlusJakartaSans-" + weight, size: size) }
}

private struct Score: View {
    let label: String
    let value: Int
    var ahead = false
    var size: CGFloat = 30

    var body: some View {
        VStack(spacing: 0) {
            Text(label).font(Look.font(11, "Bold")).kerning(0.8).foregroundColor(.white.opacity(0.6))
            Text("\(value)").font(Look.font(size, "Bold")).monospacedDigit().foregroundColor(ahead ? Look.lime : .white)
                .contentTransition(.numericText())
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(label.capitalized) \(value)")
    }
}

private struct LockScreenScore: View {
    let name: String
    let state: GameActivityAttributes.ContentState
    let stale: Bool

    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 7) {
                Circle().fill(stale ? Color.gray : Look.green).frame(width: 8, height: 8).accessibilityHidden(true)
                Text(name).font(Look.font(15, "SemiBold")).lineLimit(1)
                Spacer()
                if let start = state.startedAt, !stale {
                    Text(timerInterval: start...start.addingTimeInterval(12 * 3600), countsDown: false)
                        .font(Look.font(14, "SemiBold")).monospacedDigit().foregroundColor(.white.opacity(0.7))
                        .multilineTextAlignment(.trailing)
                        .frame(width: 80, alignment: .trailing)
                        .accessibilityLabel("Tempo di gioco")
                }
            }
            HStack(alignment: .center) {
                Score(label: "NOI", value: state.us, ahead: state.us > state.them, size: 46)
                Spacer()
                VStack(spacing: 4) {
                    Text(state.status).font(Look.font(13, "Medium")).foregroundColor(.white.opacity(0.7))
                    Text(state.possession).font(Look.font(13, "Bold"))
                        .padding(.horizontal, 12).padding(.vertical, 5)
                        .background(.white.opacity(0.13), in: Capsule())
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                Spacer()
                Score(label: "LORO", value: state.them, ahead: state.them > state.us, size: 46)
            }
            if stale {
                Text("Non aggiornato da un po’: apri l’app").font(Look.font(12, "Regular")).foregroundColor(.white.opacity(0.6))
            }
        }
        .foregroundColor(.white)
    }
}

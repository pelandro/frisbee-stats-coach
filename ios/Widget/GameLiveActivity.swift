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
                .padding(14)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Score(label: "NOI", value: context.state.us) }
                DynamicIslandExpandedRegion(.trailing) { Score(label: "LORO", value: context.state.them) }
                DynamicIslandExpandedRegion(.bottom) {
                    Text("\(context.state.status) · \(context.state.possession)").font(.footnote).lineLimit(1)
                }
            } compactLeading: {
                Text("\(context.state.us)").font(.headline.monospacedDigit()).foregroundStyle(.green)
            } compactTrailing: {
                Text("\(context.state.them)").font(.headline.monospacedDigit())
            } minimal: {
                Text("\(context.state.us)-\(context.state.them)").font(.caption2.monospacedDigit()).minimumScaleFactor(0.6)
            }
        }
    }
}

private struct Score: View {
    let label: String
    let value: Int

    var body: some View {
        VStack(spacing: 0) {
            Text(label).font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
            Text("\(value)").font(.system(.title, design: .rounded).weight(.heavy).monospacedDigit())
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
        VStack(spacing: 6) {
            HStack {
                Text(name).font(.subheadline.weight(.semibold)).lineLimit(1)
                Spacer()
                if let start = state.startedAt, !stale {
                    Text(timerInterval: start...start.addingTimeInterval(12 * 3600), countsDown: false)
                        .font(.subheadline.monospacedDigit())
                        .multilineTextAlignment(.trailing)
                        .frame(width: 80, alignment: .trailing)
                        .accessibilityLabel("Tempo di gioco")
                }
            }
            HStack(alignment: .center) {
                Score(label: "NOI", value: state.us)
                Spacer()
                VStack(spacing: 2) {
                    Text(state.status).font(.footnote)
                    Text(state.possession).font(.footnote.weight(.semibold))
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                Spacer()
                Score(label: "LORO", value: state.them)
            }
            if stale {
                Text("Non aggiornato da un po’: apri l’app").font(.caption2).foregroundStyle(.secondary)
            }
        }
    }
}

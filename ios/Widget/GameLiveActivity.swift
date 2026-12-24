import ActivityKit
import SwiftUI
import WidgetKit

@main
struct UltimateWidgets: WidgetBundle {
    var body: some Widget { GameLiveActivity() }
}

/// Il punteggio sul blocco schermo e nella Dynamic Island. Il disegno sta in `App/Shared/LiveScoreViews.swift`,
/// così le prove possono fotografarlo e «Partite» usa lo stesso tabellone.
struct GameLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GameActivityAttributes.self) { context in
            LockScreenBoard(score: LiveScore(context.attributes, context.state), stale: context.isStale)
                .activityBackgroundTint(BoardLook.ink)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let score = LiveScore(context.attributes, context.state)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { BoardTeam(score: score, ours: true, size: 34).padding(.leading, 8) }
                DynamicIslandExpandedRegion(.trailing) { BoardTeam(score: score, ours: false, size: 34).padding(.trailing, 8) }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 3) {
                        BoardStatus(score: score, size: 13).minimumScaleFactor(0.75)
                        if let start = score.startedAt, !context.isStale { BoardClock(start: start, size: 13) }
                    }
                    .padding(.top, 4)
                }
                DynamicIslandExpandedRegion(.bottom) { IslandBottom(score: score) }
            } compactLeading: {
                IslandSide(score: score, ours: true)
            } compactTrailing: {
                IslandSide(score: score, ours: false)
            } minimal: {
                IslandMinimal(score: score)
            }
            .keylineTint(score.tint)
        }
    }
}

private extension LiveScore {
    init(_ game: GameActivityAttributes, _ state: GameActivityAttributes.ContentState) {
        self.init(name: game.gameName, us: state.us, them: state.them, status: state.status, possession: state.possession, side: state.side,
                  attack: state.attack, cap: state.cap, startedAt: state.startedAt, timeoutEnd: state.timeoutEnd, last: state.last)
    }
}

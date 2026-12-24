import SwiftUI
import UltimateCore

/// L'immagine da mandare in chat (1080 × 1350): risultato, quattro numeri, i migliori tre. Colori fissi: chi la riceve la vede sempre uguale.
struct StaffCardView: View {
    static let size = CGSize(width: 360, height: 450)   // resa a 3x
    let card: StaffCard

    private let ink = Color(red: 0.06, green: 0.09, blue: 0.08)
    private let soft = Color(red: 0.36, green: 0.42, blue: 0.40)

    private var tint: [Color] {
        switch card.kind {
        case "w": return [Color(red: 0.09, green: 0.52, blue: 0.36), Color(red: 0.05, green: 0.40, blue: 0.27)]
        case "l": return [Color(red: 0.82, green: 0.21, blue: 0.16), Color(red: 0.56, green: 0.12, blue: 0.09)]
        case "d": return [Color(red: 0.29, green: 0.35, blue: 0.42), Color(red: 0.20, green: 0.25, blue: 0.30)]
        default: return [Color(red: 0.04, green: 0.39, blue: 0.79), Color(red: 0.04, green: 0.28, blue: 0.59)]
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 3) {
                Text(card.result).font(.jakarta(13, .heavy)).kerning(0.8)
                Text(card.name).font(.jakarta(19, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                Text("\(card.us) – \(card.them)").font(.jakarta(64, .heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                Text(card.info).font(.jakarta(11.5, .medium)).lineLimit(1).minimumScaleFactor(0.7)
            }
            .foregroundColor(.white)
            .padding(.horizontal, 20).padding(.top, 16).padding(.bottom, 22)
            .frame(maxWidth: .infinity)
            .background(LinearGradient(colors: tint, startPoint: .topLeading, endPoint: .bottomTrailing))

            VStack(alignment: .leading, spacing: 7) {
                ForEach(0..<2, id: \.self) { row in
                    HStack(spacing: 7) {
                        ForEach(Array(card.tiles.dropFirst(row * 2).prefix(2).enumerated()), id: \.offset) { _, tile in self.tile(tile) }
                    }
                }
                if !card.top.isEmpty {
                    Text("Migliori per plus/minus").font(.jakarta(12, .bold)).foregroundColor(ink).padding(.top, 2)
                    ForEach(Array(card.top.enumerated()), id: \.offset) { _, best in self.best(best) }
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 20).padding(.top, 10)
            Text("Ultimate Stats").font(.jakarta(8.5, .semibold)).foregroundColor(soft).padding(.bottom, 7)
        }
        .frame(width: Self.size.width, height: Self.size.height)
        .background(Color(red: 0.95, green: 0.96, blue: 0.95))
        .environment(\.dynamicTypeSize, .large)
        .environment(\.colorScheme, .light)
    }

    private func tile(_ tile: StaffCard.Tile) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(tile.label).font(.jakarta(10, .semibold)).foregroundColor(soft)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(tile.value).font(.jakarta(19, .heavy)).monospacedDigit().foregroundColor(ink)
                Text(tile.note).font(.jakarta(9, .medium)).foregroundColor(soft).lineLimit(1).minimumScaleFactor(0.7)
            }
        }
        .padding(.horizontal, 11).padding(.vertical, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
    }

    private func best(_ best: StaffCard.Best) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 0) {
                Text(best.name).font(.jakarta(11.5, .bold)).foregroundColor(ink)
                Text(best.note).font(.jakarta(8.5, .medium)).foregroundColor(soft)
            }
            .lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 6)
            Text(best.value).font(.jakarta(16, .heavy)).monospacedDigit().foregroundColor(Color(red: 0.05, green: 0.48, blue: 0.33))
        }
        .padding(.horizontal, 11).padding(.vertical, 4)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
    }

    /// PNG pronto da condividere, o nil se i dati non sono leggibili.
    @MainActor static func png(from data: Data) -> Data? {
        guard let card = try? JSONDecoder().decode(StaffCard.self, from: data) else { return nil }
        let renderer = ImageRenderer(content: StaffCardView(card: card))
        renderer.scale = 3
        renderer.isOpaque = true
        return renderer.uiImage?.pngData()
    }
}

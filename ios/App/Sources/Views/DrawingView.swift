import SwiftUI
import UIKit
import UltimateCore

/// Disegna un grafico o il campo con le forme calcolate dal motore. Se il disegno è toccabile (il campo dal vivo),
/// rimanda il punto come frazioni 0…1.
struct DrawingView: View {
    @EnvironmentObject private var model: AppModel
    let drawing: Drawing

    var body: some View {
        Canvas { context, size in
            let scale = size.width / drawing.width
            context.scaleBy(x: scale, y: scale)
            context.translateBy(x: -(drawing.minX ?? 0), y: -(drawing.minY ?? 0))
            for op in drawing.ops {
                if op.k == "text" { draw(text: op, in: context) } else { draw(shape: op, in: context) }
            }
        }
        .aspectRatio(drawing.width / drawing.height, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: drawing.tap == nil ? 0 : 12, style: .continuous))
        // il tocco si misura sul disegno esatto: la sovrapposizione va prima di ogni riquadro che lo centra
        .overlay {
            if let action = drawing.tap {
                GeometryReader { proxy in
                    Color.clear.contentShape(Rectangle())
                        .gesture(SpatialTapGesture().onEnded { value in
                            guard proxy.size.width > 0, proxy.size.height > 0 else { return }
                            model.tapField(action,
                                           x: min(1, max(0, value.location.x / proxy.size.width)),
                                           y: min(1, max(0, value.location.y / proxy.size.height)))
                        })
                }
            }
        }
        // il campo toccabile non supera il 60% dell'altezza: si limita la larghezza, così le proporzioni restano
        .frame(maxWidth: drawing.tap == nil ? .infinity : UIScreen.main.bounds.height * 0.6 * drawing.width / drawing.height)
        .frame(maxWidth: .infinity)
        .accessibilityElement()
        .accessibilityLabel(drawing.label)
        .accessibilityAddTraits(drawing.tap == nil ? .isImage : .allowsDirectInteraction)
    }

    private func draw(shape op: Drawing.Op, in context: GraphicsContext) {
        var path = Path()
        for command in PathCommand.parse(op.d ?? "") {
            switch command {
            case .move(let x, let y): path.move(to: CGPoint(x: x, y: y))
            case .line(let x, let y): path.addLine(to: CGPoint(x: x, y: y))
            case .curve(let a, let b, let c, let d, let x, let y):
                path.addCurve(to: CGPoint(x: x, y: y), control1: CGPoint(x: a, y: b), control2: CGPoint(x: c, y: d))
            case .quad(let a, let b, let x, let y):
                path.addQuadCurve(to: CGPoint(x: x, y: y), control: CGPoint(x: a, y: b))
            case .close: path.closeSubpath()
            }
        }
        let opacity = op.opacity ?? 1
        if let fill = Color.drawing(op.fill) {
            context.fill(path, with: .color(fill.opacity(opacity * (op.fillOpacity ?? 1))))
        }
        if let stroke = Color.drawing(op.stroke) {
            let round = op.round ?? false
            let style = StrokeStyle(lineWidth: op.width ?? 1, lineCap: round ? .round : .butt, lineJoin: round ? .round : .miter,
                                    dash: (op.dash ?? []).map { CGFloat($0) })
            context.stroke(path, with: .color(stroke.opacity(opacity)), style: style)
        }
    }

    private func draw(text op: Drawing.Op, in context: GraphicsContext) {
        guard let string = op.s, let color = Color.drawing(op.fill) else { return }
        var context = context
        var x = op.x ?? 0
        if op.angle == nil, op.anchor != "end" {
            // una scritta sull'orlo non si taglia: rientra quanto basta
            let points = CGFloat(op.size ?? 4)
            let font = UIFont(name: "PlusJakartaSans-Bold", size: points) ?? UIFont.systemFont(ofSize: points)
            let width = Double((string as NSString).size(withAttributes: [.font: font]).width)
            x = min(x, (drawing.minX ?? 0) + drawing.width - (op.anchor == "middle" ? width / 2 : width))
        }
        context.translateBy(x: x, y: op.y ?? 0)
        if let angle = op.angle { context.rotate(by: .degrees(angle)) }
        let size = op.size ?? 4
        let text = Text(string).font(.custom(op.bold == true ? "PlusJakartaSans-Bold" : "PlusJakartaSans-Medium", fixedSize: size))
            .foregroundColor(color.opacity(op.opacity ?? 1))
        let horizontal: CGFloat = op.anchor == "middle" ? 0.5 : op.anchor == "end" ? 1 : 0
        // senza «middle» la coordinata y è la linea di base del testo, come in SVG
        context.draw(text, at: .zero, anchor: UnitPoint(x: horizontal, y: op.middle == true ? 0.5 : 0.8))
    }
}

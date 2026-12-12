import AppKit

// A 24 × 20 pt optical grid. Cut-outs in the cloud remain transparent in template mode.
enum Portrait {
  static func draw(_ state: Room?, _ t: Double, size: CGFloat = 24, override: String? = nil)
    -> NSImage
  {
    let small = size == 24
    let action = override ?? state?.event.action ?? "idle"
    let prop: String
    switch action {
    case "celebrate", "happy", "shy", "drink", "lantern", "moon", "stars", "present": prop = action
    case "focus", "pause", "study", "read": prop = "book"
    case "sleep", "rest": prop = "sleep"
    default: prop = override ?? state?.festival ?? state?.weather ?? "clear"
    }
    let night = prop == "sleep"
    let joy = ["happy", "celebrate", "shy"].contains(prop)
    let cycle = t.truncatingRemainder(dividingBy: 12)
    let pulse = cycle < 2 ? sin(cycle * .pi / 2) : 0
    let bob =
      prop == "celebrate" ? -1.9 * abs(sin(t * 4)) : (night ? 0.38 * sin(t * 1.5) : -0.58 * pulse)
    let image = NSImage(size: NSSize(width: size, height: size * 20 / 24), flipped: true) { rect in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      c.scaleBy(x: rect.width / 24, y: rect.width / 24)
      c.setLineCap(.round)
      c.setLineJoin(.round)
      let ink = NSColor(srgbRed: 0.105, green: 0.10, blue: 0.18, alpha: 1)
      let cream = NSColor(srgbRed: 1, green: 0.93, blue: 0.73, alpha: 1)
      let gold = NSColor(srgbRed: 1, green: 0.74, blue: 0.28, alpha: 1)
      let coral = NSColor(srgbRed: 0.93, green: 0.34, blue: 0.28, alpha: 1)
      let mint = NSColor(srgbRed: 0.23, green: 0.63, blue: 0.61, alpha: 1)
      func paint(_ color: NSColor = .white, cut: Bool = false) {
        c.setBlendMode(small && cut ? .clear : .normal)
        c.setFillColor((small ? NSColor.black : color).cgColor)
        c.setStrokeColor((small ? NSColor.black : color).cgColor)
      }
      func oval(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ width: Double = 0) {
        let r = CGRect(x: x - rx, y: y - ry, width: rx * 2, height: ry * 2)
        if width > 0 {
          c.setLineWidth(width)
          c.strokeEllipse(in: r)
        } else {
          c.fillEllipse(in: r)
        }
      }
      func line(_ points: [Double], _ width: Double = 1) {
        c.beginPath()
        c.move(to: CGPoint(x: points[0], y: points[1]))
        for i in stride(from: 2, to: points.count, by: 2) {
          c.addLine(to: CGPoint(x: points[i], y: points[i + 1]))
        }
        if width == 0 {
          c.closePath()
          c.fillPath()
        } else {
          c.setLineWidth(width)
          c.strokePath()
        }
      }
      func star(_ x: Double, _ y: Double, _ radius: Double) {
        var p = [Double]()
        for i in 0..<8 {
          let a = Double(i) * Double.pi / 4
          let r = i % 2 == 0 ? radius : radius * 0.36
          p += [x + r * cos(a), y + r * sin(a)]
        }
        line(p, 0)
      }
      let side = [
        "snow", "sleep", "lantern", "moon", "stars", "happy", "celebrate", "present", "drink",
      ].contains(prop)
      let rain = prop == "rain" || prop == "storm"
      let hat =
        prop == "present"
        && (state?.day.hasSuffix("12-25") == true || state?.day.hasSuffix("12-24") == true)
      c.saveGState()
      c.translateBy(x: side ? 9.8 : 12, y: (rain ? 12.3 : 10.1) + bob)
      c.rotate(by: 0.048 * pulse)
      let scale = rain ? 0.76 : side ? 0.91 : 1.0
      c.scaleBy(x: scale, y: scale)
      c.translateBy(x: -12, y: -10)
      let cloud = CGMutablePath()
      cloud.move(to: CGPoint(x: 5, y: 15.3))
      func curve(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double, _ x: Double, _ y: Double) {
        cloud.addCurve(
          to: CGPoint(x: x, y: y), control1: CGPoint(x: x1, y: y1), control2: CGPoint(x: x2, y: y2))
      }
      curve(0.7, 13.8, 1.1, 7.1, 5.7, 6.3)
      curve(6.2, 1.6, 11.9, 0.1, 14.6, 3.5)
      curve(18.7, 2.5, 21.6, 5.7, 20.5, 9)
      curve(24.4, 12.3, 21.3, 16.7, 18.2, 16.4)
      curve(16.6, 19.0, 14.7, 17.9, 12, 17.9)
      curve(9, 17.9, 6.1, 19.0, 5, 15.3)
      paint()
      if small {
        c.addPath(cloud)
        c.fillPath()
      } else {
        c.saveGState()
        c.addPath(cloud)
        c.clip()
        let gradient = CGGradient(
          colorsSpace: CGColorSpaceCreateDeviceRGB(),
          colors: [
            NSColor.white.cgColor, NSColor(srgbRed: 0.8, green: 0.84, blue: 1, alpha: 1).cgColor,
          ] as CFArray, locations: [0.32, 1])!
        c.drawLinearGradient(
          gradient, start: CGPoint(x: 10, y: 2), end: CGPoint(x: 14, y: 18),
          options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        c.restoreGState()
        paint(NSColor.white.withAlphaComponent(0.8))
        c.addPath(cloud)
        c.setLineWidth(0.22)
        c.strokePath()
        paint(NSColor.systemPink.withAlphaComponent(0.28))
        oval(7.3, 11.4, 1.2, 0.47)
        oval(16, 11.4, 1.2, 0.47)
      }
      paint(ink, cut: true)
      let blink = cycle > 1.08 && cycle < 1.28
      let y = prop == "book" ? 8.4 : 9
      for x in [9.0, 14.0] {
        if night || blink || joy {
          line([x - 1, y, x, y + (joy ? -0.72 : 0.55), x + 1, y], small ? 1.12 : 0.66)
        } else {
          oval(x, y, small ? 1.13 : 0.97, 1.6)
        }
      }
      let adjust = cycle > 1.4 && cycle < 2 ? 0.5 * sin((cycle - 1.4) * 5.236) : 0
      oval(14, y - adjust, 2.86, 2.86, small ? 1.02 : 0.54)
      line([16.4, y + 1.6 - adjust, 17.6, y + 3.5, 19, y + 4], small ? 0.87 : 0.4)
      oval(19, y + 4, 0.48, 0.48)
      if prop == "book" {
        let shape = [
          6.6, 13.1, 9.3, 13.1, 12, 14.2, 14.7, 13.1, 17.4, 13.1, 17.4, 17.7, 14.7, 17.7, 12, 18.7,
          9.3, 17.7, 6.6, 17.7, 6.6, 13.1,
        ]
        paint(ink, cut: true)
        line(shape, 2.5)
        paint(cream)
        line(shape, 0)
        paint(ink, cut: true)
        line([12, 14, 12, 18.6], 0.86)
        let page = t.truncatingRemainder(dividingBy: 6)
        if page > 0.12 && page < 1.45 {
          let edge = 12 + 4 * cos((page - 0.12) * 2.36)
          line([edge, 12.4, 12, 14, 12, 18, edge, 16.6, edge, 12.4], 0.8)
        }
      } else {
        line([8.6, 13.5, 15.4, 16.6, 15.4, 13.5, 8.6, 16.6], 0)
        oval(12, 15, 0.86, 0.86)
      }
      c.restoreGState()
      let drift = sin(t * 1.6)
      paint(cream)
      switch prop {
      case "sleep":
        let h = 3.5 + drift
        line([17, h, 20, h, 17, h + 3.6, 20, h + 3.6], 1.2)
        line([21, h - 1.2, 23, h - 1.2, 21, h + 1.3, 23, h + 1.3], 0.85)
      case "snow":
        let a = 3.1 + t.truncatingRemainder(dividingBy: 7) * 1.9
        for k in 0..<3 {
          let rad = Double(k) * Double.pi / 3
          let dx = 2.15 * cos(rad)
          let dy = 2.15 * sin(rad)
          line([21 - dx, a - dy, 21 + dx, a + dy], 0.95)
        }
        oval(20.5, a > 10 ? a - 7 : a + 7, 0.8, 0.8)
      case "rain", "storm":
        paint(mint)
        c.beginPath()
        c.move(to: CGPoint(x: 1, y: 6))
        c.addCurve(
          to: CGPoint(x: 23, y: 6), control1: CGPoint(x: 4, y: -0.5),
          control2: CGPoint(x: 20, y: -0.5))
        for x in [17.5, 12, 6.5, 1] {
          c.addQuadCurve(to: CGPoint(x: x, y: 6), control: CGPoint(x: x + 2.75, y: 4))
        }
        c.fillPath()
        line([12, 0.9, 12, 2], 1.2)
        line([3, 6, 3, 13.5, 2, 14.2, 1, 13], 1.15)
      case "drink":
        paint(ink, cut: true)
        line([14.8, 12.8, 20.5, 12.8, 20, 17.7, 15.3, 17.7, 14.8, 12.8], 2.5)
        paint(coral)
        oval(20.8, 15.2, 1.85, 1.68, 1.1)
        line([14.6, 12.6, 20.7, 12.6, 20, 18, 15.3, 18], 0)
        paint(cream)
        line([20, 10.7, 19.6 + drift * 0.4, 9, 20.3, 7.6 + drift], 1.1)
      case "lantern":
        paint(gold)
        line([20, 2, 20, 15])
        line([18, 4, 22, 4])
        paint(coral)
        oval(20, 8.5, 3.1, 3.8)
        paint(cream, cut: true)
        oval(20, 8.5, 1.27, 3.5, 0.8)
      case "present" where hat:
        paint(coral)
        line([10, 4.1, 16, 0.8, 21.4, 5.1, 17, 4.1, 16, 7], 0)
        paint(cream, cut: true)
        line([10, 4.1, 16, 7], 1.4)
        paint(cream)
        oval(21.4, 5.1, 1.65, 1.65)
      case "moon":
        oval(20.5, 5, 3, 3)
        paint(ink, cut: true)
        oval(21.7, 4.3, 2.4, 2.4)
      case "stars", "celebrate", "present", "happy":
        paint(gold)
        star(20, 4, 2.3 + 0.45 * drift)
        star(21.4, 10, 1.3)
      default: break
      }
      return true
    }
    image.isTemplate = small
    return image
  }
}

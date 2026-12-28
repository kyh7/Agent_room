import AppKit

// A 24 × 20 pt optical grid. Cut-outs in the cloud remain transparent in template mode.
enum Portrait {
  static func isReading(_ action: String?) -> Bool {
    action == "read" || action == "study" || action == "focus"
  }

  // The status item and panel share the activity clock.
  private static func readingTime(_ state: Room?, _ t: Double) -> Double {
    max(0, t - (state?.event.at ?? 0) / 1000).truncatingRemainder(dividingBy: 8)
  }
  // Keep the cache independent of Room, especially its journal and changing clock.
  struct Pose: Hashable {
    let prop: String
    let reading, hat: Bool
    var cycle, page, drift, bob, snow: Double
  }

  static func pose(_ state: Room?, _ t: Double, override: String? = nil) -> Pose {
    let action = override ?? state?.event.action ?? "idle"
    let prop: String
    switch action {
    case "celebrate", "happy", "shy", "drink", "lantern", "moon", "stars", "present": prop = action
    case "focus", "pause", "study", "read": prop = "book"
    case "sleep", "rest": prop = "sleep"
    default:
      let weather = state?.weather ?? "clear"
      let decoration = weather == "clear" && state?.phase == "night" ? "moon" : weather
      prop = override ?? state?.festival ?? decoration
    }
    let reading = isReading(action)
    let hat = prop == "present"
      && (state?.day.hasSuffix("12-25") == true || state?.day.hasSuffix("12-24") == true)
    return Pose(
      prop: prop, reading: reading, hat: hat, cycle: t.truncatingRemainder(dividingBy: 12),
      page: reading ? readingTime(state, t) : 0,
      drift: ["sleep", "fog", "drink", "stars", "celebrate", "present", "happy"].contains(prop)
        ? sin(t * 1.6) : 0,
      bob: prop == "celebrate" ? -1.9 * abs(sin(t * 4)) : prop == "sleep" ? 0.38 * sin(t * 1.5) : 0,
      snow: prop == "snow" ? t.truncatingRemainder(dividingBy: 7) : 0)
  }

  // Sample the same curves at visible changes. No timer runs through the long still section.
  static func status(_ state: Room?, at time: Double, moving: Bool, compact: Bool = false) -> (Pose, Double) {
    var p = pose(state, moving ? time : 0)
    guard moving else { return (p, .infinity) }
    let pulse = [0.0, 0.27, 0.74, 1.09, 1.29, 1.68, 2.0, 12.0]
    let boundary = pulse.firstIndex { $0 > p.cycle }!
    var delay = pulse[boundary] - p.cycle + (p.cycle >= 2 ? pulse[1] : 0)
    p.cycle = p.cycle >= 2 ? 0 : pulse[boundary - 1]
    if p.reading && compact && state?.event.auto == true {
      // In a 24pt automatic reading pose the gaze alone moves < 0.3pt.
      // Concentrate samples around the fast edge crossing, retaining the same 8s cycle.
      let frames = [0.0, 2.4, 2.79, 2.94, 3.06, 3.16, 3.26, 3.37, 3.51, 3.69, 3.95, 8.0]
      let next = frames.firstIndex { $0 > p.page }!
      delay = min(delay, frames[next] - p.page)
      p.page = frames[next - 1]
      if p.page >= 3.95 { p.page = 0 }
    } else if p.reading {
      // Flip for 1.55s every 8s. In between, only the gaze moves.
      let step = (2.4..<3.95).contains(p.page) ? 1.0 / 12 : 1.0
      let start = p.page < 2.4 ? 0.0 : p.page < 3.95 ? 2.4 : 3.95
      let end = p.page < 2.4 ? 2.4 : p.page < 3.95 ? 3.95 : 8.0
      let key = start + floor((p.page - start) / step) * step
      delay = min(delay, min(end, key + step) - p.page)
      p.page = key
    }
    switch p.prop {
    case "snow":
      p.snow = floor(p.snow * 2) / 2
      delay = min(delay, 0.5 - time.truncatingRemainder(dividingBy: 0.5))
    case "celebrate":
      delay = min(delay, 1 / 12)
    case "sleep", "drink", "fog", "stars", "present", "happy":
      p.drift = (p.drift * 4).rounded() / 4
      p.bob = (p.bob * 8).rounded() / 8
      delay = min(delay, 0.45)
    default: break
    }
    return (p, delay)
  }

  // AppKit can request the same template several times for different status bar replicas.
  // Render each scale once, without retaining a vector drawing closure per replica.
  static func template(_ pose: Pose) -> NSImage {
    template(draw(pose, size: 24))
  }

  static func template(_ vector: NSImage) -> NSImage {
    let image = NSImage(size: vector.size)
    for scale in [1, 2] {
      guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: Int(vector.size.width) * scale,
        pixelsHigh: Int(vector.size.height) * scale,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
        let context = NSGraphicsContext(bitmapImageRep: rep)
      else { return vector }
      NSGraphicsContext.saveGraphicsState()
      NSGraphicsContext.current = context
      context.cgContext.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
      vector.draw(in: NSRect(origin: .zero, size: vector.size))
      NSGraphicsContext.restoreGraphicsState()
      rep.size = vector.size
      image.addRepresentation(rep)
    }
    image.isTemplate = true
    return image
  }

  static func draw(_ state: Room?, _ t: Double, size: CGFloat = 24, override: String? = nil)
    -> NSImage
  {
    draw(pose(state, t, override: override), size: size)
  }

  static func draw(_ pose: Pose, size: CGFloat) -> NSImage {
    let small = size == 24
    let prop = pose.prop, reading = pose.reading, pageTime = pose.page, hat = pose.hat
    let progress = min(1, max(0, (pageTime - 2.4) / 1.55))
    let turn = progress * progress * (3 - 2 * progress)
    let lift = sin(.pi * turn)
    let night = prop == "sleep"
    let joy = ["happy", "celebrate", "shy"].contains(prop)
    let cycle = pose.cycle
    let pulse = cycle < 2 ? sin(cycle * .pi / 2) : 0
    let bob =
      prop == "celebrate" || night ? pose.bob : -0.58 * pulse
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
      let y = prop == "book" ? 8.12 : 9
      let gaze = reading ? 0.28 * cos((pageTime - 2.4) * .pi / 2) : 0
      for x in [9.0, 14.0] {
        if night || blink || joy {
          line([x - 1, y, x, y + (joy ? -0.72 : 0.55), x + 1, y], small ? 1.12 : 0.66)
        } else {
          oval(
            x + gaze, y + (reading ? 0.36 - 0.23 * lift : 0), small ? 1.13 : 0.97,
            reading ? 1.35 : 1.6)
        }
      }
      let adjust = cycle > 1.4 && cycle < 2 ? 0.5 * sin((cycle - 1.4) * 5.236) : 0
      oval(14, y - adjust, 2.86, 2.86, small ? 1.02 : 0.54)
      line([16.4, y + 1.6 - adjust, 17.6, y + 3.5, 19, y + 4], small ? 0.87 : 0.4)
      oval(19, y + 4, 0.48, 0.48)
      if prop == "book" {
        c.saveGState()
        c.translateBy(x: 12, y: 15.7 + 0.10 * lift)
        c.rotate(by: -0.028 * sin(2 * .pi * turn))
        c.translateBy(x: -12, y: -15.7)
        let binding = NSColor(srgbRed: 0.10, green: 0.16, blue: 0.26, alpha: 1)
        let cover = NSColor(srgbRed: 0.12, green: 0.44, blue: 0.45, alpha: 1)
        func fill(_ path: CGPath, _ color: NSColor, outline: Double) {
          paint(binding, cut: true)
          c.addPath(path)
          c.setLineWidth(outline)
          c.strokePath()
          paint(color)
          c.addPath(path)
          c.fillPath()
        }
        // The sheet is on the reader's side. Its free edge travels from our
        // left to right and foreshortens as it curls over the spine.
        if lift > 0.001 {
          let angle = .pi * turn
          let x = 12 - 5.2 * cos(angle)
          let top = 12.98 - (1.85 - 0.65 * max(0, -cos(angle))) * lift
          let leaf = CGMutablePath()
          leaf.move(to: CGPoint(x: 12, y: 14.12))
          leaf.addCurve(
            to: CGPoint(x: x, y: top),
            control1: CGPoint(x: 12 - 1.9 * cos(angle), y: 12.72 - lift),
            control2: CGPoint(x: x - 1.45 * lift, y: top - 0.45 * lift))
          leaf.addQuadCurve(
            to: CGPoint(x: x + 0.82 * lift, y: 14.56),
            control: CGPoint(x: x + 1.12 * lift, y: top + 1.1))
          leaf.closeSubpath()
          fill(leaf, cream, outline: small ? 1.15 : 0.46)
        }
        // From outside we see only a narrow, curved page block above the covers.
        for side in [-1.0, 1.0] {
          c.saveGState()
          c.translateBy(x: 12, y: 0)
          c.scaleBy(x: side, y: 1)
          let pages = CGMutablePath()
          pages.move(to: CGPoint(x: 0, y: 14.03))
          pages.addQuadCurve(to: CGPoint(x: 5.24, y: 12.94), control: CGPoint(x: 2.24, y: 12.26))
          pages.addLine(to: CGPoint(x: 5.48, y: 14.25))
          pages.addLine(to: CGPoint(x: 0, y: 15.36))
          pages.closeSubpath()
          if !small { fill(pages, cream, outline: 0.55) }

          let board = CGMutablePath()
          let top = small ? 12.97 : 13.63
          board.move(to: CGPoint(x: 0, y: top + 1.05))
          board.addLine(to: CGPoint(x: 5.49, y: top))
          board.addQuadCurve(
            to: CGPoint(x: 5.96, y: top + 0.4), control: CGPoint(x: 5.96, y: top - 0.08))
          board.addLine(to: CGPoint(x: 5.96, y: 17.32))
          board.addQuadCurve(to: CGPoint(x: 5.56, y: 17.74), control: CGPoint(x: 5.96, y: 17.68))
          board.addLine(to: CGPoint(x: 0, y: 18.92))
          board.closeSubpath()
          fill(
            board, side > 0 ? cover : cover.blended(withFraction: 0.22, of: binding) ?? cover,
            outline: small ? 1.85 : 0.85)
          if !small {
            paint(gold.withAlphaComponent(0.84))
            line([1.02, 15.06, 5.42, 14.2], 0.15)
            line([1.02, 18.17, 5.42, 17.28], 0.15)
            if side > 0 { star(3.16, 16.13, 0.98) }
            // Both paws wrap around the outside edges of the binding.
            paint(binding)
            oval(5.98, 16.13, 1.16, 1.19)
            paint()
            oval(6.02, 16.06, 0.85, 0.87)
          }
          c.restoreGState()
        }
        paint(binding, cut: true)
        line([12, small ? 13.8 : 14.68, 12, 18.84], small ? 0.98 : 1.12)
        if !small {
          paint(gold)
          for y in [15.42, 18.08] { line([11.68, y, 12.32, y], 0.21) }
          paint(coral)
          line([8.35, 17.46, 8.35, 19.44, 8.84, 19, 9.33, 19.44, 9.33, 17.26], 0)
        }
        c.restoreGState()
      } else {
        line([8.6, 13.5, 15.4, 16.6, 15.4, 13.5, 8.6, 16.6], 0)
        oval(12, 15, 0.86, 0.86)
      }
      c.restoreGState()
      let drift = pose.drift
      paint(cream)
      switch prop {
      case "sleep":
        let h = 3.5 + drift
        line([17, h, 20, h, 17, h + 3.6, 20, h + 3.6], 1.2)
        line([21, h - 1.2, 23, h - 1.2, 21, h + 1.3, 23, h + 1.3], 0.85)
      case "fog":
        for i in 0..<3 {
          let x = 2 + Double(i) * 1.1 + drift
          let y = 15.8 + Double(i) * 1.42
          paint(NSColor.white.withAlphaComponent(0.72), cut: true)
          line([x, y, x + 5, y], small ? 0.9 : 0.55)
        }
      case "snow":
        let a = 3.1 + pose.snow * 1.9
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
        if prop == "storm" && !small {
          paint(gold)
          line([19, 1.3, 16.7, 3.7, 18.2, 3.7, 17.3, 6.2, 20.3, 2.9, 18.9, 2.9], 0)
        }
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
        c.beginPath()
        c.addArc(
          center: CGPoint(x: 20.5, y: 5), radius: 3, startAngle: 0, endAngle: 1.5 * .pi,
          clockwise: false)
        c.addQuadCurve(to: CGPoint(x: 23.5, y: 5), control: CGPoint(x: 19.3, y: 6.2))
        c.fillPath()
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

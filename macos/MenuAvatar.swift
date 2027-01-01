import AppKit

// The choice belongs to this Mac. Room events only drive the original BULE icon.
enum MenuAvatar: String, CaseIterable {
  case bule, hachi, runner, kitten, usagi, bear

  var name: String {
    switch self {
    case .bule: return "BULE"
    case .runner: return "跑跑猫"
    case .kitten: return "糯米猫"
    case .usagi: return "乌萨奇"
    case .hachi: return "小八"
    case .bear: return "自嘲熊"
    }
  }

  enum Frame: Hashable {
    case bule(Portrait.Pose)
    case mascot(MenuAvatar, Int)

    func template() -> NSImage {
      switch self {
      case .bule(let pose): return Portrait.template(pose)
      case .mascot(let avatar, let index):
        return Portrait.template(avatar.drawing(index))
      }
    }
  }

  // Each pose holds until its end time. No timer wakeups during a long rest.
  fileprivate struct Beat {
    enum Eyes { case open, half, closed }
    let end, motion: Double
    let eyes: Eyes
    let flick: Double

    init(_ end: Double, _ motion: Double = 0, _ eyes: Eyes = .open, flick: Double = 0) {
      self.end = end
      self.motion = motion
      self.eyes = eyes
      self.flick = flick
    }
  }

  private static let sequences: [MenuAvatar: [Beat]] = [
    .kitten: [
      Beat(1.6), Beat(1.68, 0.3, .half), Beat(1.78, 0.8, .closed), Beat(1.87, 1, .half),
      Beat(2, 0.65), Beat(2.16, 0.25), Beat(3.7), Beat(3.79, flick: 0.6),
      Beat(3.90, flick: 1), Beat(4, flick: -0.28), Beat(4.13, flick: 0.5), Beat(4.24, flick: 0.2),
    ],
    .usagi: [
      Beat(1.1), Beat(1.22, -0.45), Beat(1.31, 0.28), Beat(1.40, 0.9), Beat(1.53, 1),
      Beat(1.63, 0.55), Beat(1.74, -0.3), Beat(1.86, 0.2), Beat(2, 0.1), Beat(3.6),
      Beat(3.68, 0, .half), Beat(3.80, 0, .closed), Beat(3.89, 0, .half),
    ],
    .hachi: [
      Beat(1.3), Beat(1.44, 0.28), Beat(1.57, 0.72), Beat(2.26, 1), Beat(2.38, 1, .half),
      Beat(2.50, 1, .closed), Beat(2.6, 0.87, .half), Beat(2.72, 0.54), Beat(2.85, 0.2),
      Beat(3, -0.1), Beat(4.6), Beat(4.70, 0, .half), Beat(4.81, 0, .closed), Beat(4.94, 0, .half),
    ],
    .bear: [
      Beat(1.4), Beat(1.55, 0.35), Beat(1.70, 0.85), Beat(2.30, 1), Beat(2.44, 0.55),
      Beat(2.60, 0.15), Beat(4.0), Beat(4.09, 0, .half), Beat(4.23, 0, .closed), Beat(4.34, 0, .half),
    ],
  ]
  private var beats: [Beat] { Self.sequences[self] ?? [] }

  // Extend only the neutral pose between loops. Choose the hold at a loop boundary,
  // so changing idle or panel state never skips or stretches a moving frame.
  struct AnimationClock {
    private var current: MenuAvatar?
    private var start = 0.0
    mutating func time(for avatar: MenuAvatar, now: Double, rest: Double) -> Double {
      guard let duration = avatar.beats.last?.end else {
        current = nil
        return now
      }
      if current != avatar || now < start - 8 || now - start > duration + 8 {
        current = avatar
        start = now
      } else if now >= start + duration {
        start += duration + rest
        if now >= start + duration { start = now }
      }
      return now - start
    }
  }

  func status(_ room: Room?, at time: Double, moving: Bool, compact: Bool = false) -> (Frame, Double) {
    if self == .bule {
      let (pose, delay) = Portrait.status(room, at: time, moving: moving, compact: compact)
      return (.bule(pose), delay)
    }
    guard moving else {
      return (.mascot(self, self == .runner ? Stride.still : 0), .infinity)
    }
    if self == .runner {
      let step = Stride.step
      let phase = time.truncatingRemainder(dividingBy: step * Double(Stride.frames.count))
      let index = Int(phase / step)
      return (.mascot(self, index), Double(index + 1) * step - phase)
    }
    let frames = beats
    let phase = time < 0 ? time : time.truncatingRemainder(dividingBy: frames.last!.end)
    let index = frames.firstIndex { $0.end > phase }!
    return (.mascot(self, index), frames[index].end - phase)
  }

  private func drawing(_ index: Int) -> NSImage {
    let image = NSImage(size: NSSize(width: self == .runner ? 34 : 24, height: 20), flipped: true) { _ in
      guard let context = NSGraphicsContext.current?.cgContext else { return false }
      let pen = Ink(context)
      if self == .runner {
        pen.run(index)
      } else {
        pen.face(self, beats[index])
      }
      return true
    }
    image.isTemplate = true
    return image
  }
}

// Draw directly on a transparent point grid. AppKit supplies the foreground color.
private struct Ink {
  let c: CGContext
  init(_ c: CGContext) {
    self.c = c
    c.setLineCap(.round)
    c.setLineJoin(.round)
    c.setFillColor(gray: 0, alpha: 1)
    c.setStrokeColor(gray: 0, alpha: 1)
  }

  func cut(_ on: Bool) { c.setBlendMode(on ? .clear : .normal) }
  func oval(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double) {
    c.fillEllipse(in: CGRect(x: x - rx, y: y - ry, width: rx * 2, height: ry * 2))
  }
  func start(_ x: Double, _ y: Double) {
    c.beginPath()
    c.move(to: CGPoint(x: x, y: y))
  }
  func line(_ x: Double, _ y: Double) { c.addLine(to: CGPoint(x: x, y: y)) }
  func bend(_ cx: Double, _ cy: Double, _ x: Double, _ y: Double) {
    c.addQuadCurve(to: CGPoint(x: x, y: y), control: CGPoint(x: cx, y: cy))
  }
  func curve(_ a: Double, _ b: Double, _ d: Double, _ e: Double, _ x: Double, _ y: Double) {
    c.addCurve(to: CGPoint(x: x, y: y), control1: CGPoint(x: a, y: b), control2: CGPoint(x: d, y: e))
  }
  func stroke(_ width: Double) {
    c.setLineWidth(width)
    c.strokePath()
  }
  func fill() { c.fillPath() }
  func mirror(_ draw: (Double) -> Void) {
    for side in [-1.0, 1.0] {
      c.saveGState()
      c.scaleBy(x: side, y: 1)
      draw(side)
      c.restoreGState()
    }
  }
}

// Five-frame right-facing running cat on a 68 × 40 grid.
private enum Stride {
  static let still = 1
  static let step = 0.12
  static let frames = [4.4, 5.4, 6.1, 5.0, 4.1]
}

extension Ink {
  func run(_ index: Int) {
    c.scaleBy(x: 0.5, y: 0.5)
    let hx = 64.0, hy = Stride.frames[index]
    switch index {
    case 0: // Extended leap: stretched back, split reaching front paws, scissor trailing hind legs.
      start(52.2, 13.4)
      line(58.0, 20.8)
      // Far front leg reaching forward
      curve(57.2, 22.4, 60.2, 24.4, 62.6, 26.8)
      curve(64.2, 28.4, 63.6, 30.6, 61.3, 30.6)
      bend(59.6, 30.6, 57.6, 28.8)
      // Near front leg reaching forward-down with clear gap
      curve(59.4, 30.8, 61.2, 32.8, 60.8, 34.4)
      curve(60.2, 36.2, 57.6, 36.2, 55.6, 34.6)
      curve(53.0, 32.5, 50.2, 29.0, 46.8, 25.8)
      // Stretched belly into thigh
      curve(42.0, 25.4, 36.8, 24.4, 33.0, 24.6)
      curve(30.6, 26.8, 26.2, 27.0, 23.2, 26.0)
      // Near hind leg with hock bend and rounded paw
      curve(21.8, 29.0, 21.4, 32.2, 19.4, 33.0)
      curve(17.2, 33.8, 16.0, 32.0, 16.8, 29.6)
      bend(17.4, 27.8, 17.8, 26.6)
      // Far hind leg kicking back slightly behind near leg
      curve(15.6, 29.2, 13.8, 31.2, 12.0, 30.8)
      curve(10.2, 30.4, 10.6, 28.0, 12.6, 26.0)
      bend(15.4, 23.2, 18.0, 19.6)
      // Clear tail sweeping out above the hind legs
      curve(13.6, 19.8, 9.6, 21.6, 7.0, 23.6)
      curve(4.8, 25.2, 3.2, 23.2, 4.6, 21.0)
      curve(7.6, 16.4, 13.8, 13.4, 22.0, 11.5)
      curve(29.0, 9.5, 36.2, 9.8, 43.4, 12.2)
      bend(47.8, 13.6, 52.2, 13.4)
      fill()
    case 1: // Landing stride: separated front legs catching weight, hind legs swinging forward.
      start(51.8, 14.6)
      line(58.0, 22.6)
      // Leading front leg reaching forward-down
      curve(56.8, 25.4, 59.0, 28.8, 61.0, 31.4)
      curve(62.4, 33.2, 60.8, 35.8, 58.2, 35.6)
      curve(55.4, 35.4, 52.6, 32.2, 49.6, 27.4)
      bend(48.6, 25.8, 47.4, 26.8)
      // Trailing front leg planted steeper with clear air gap
      curve(47.8, 29.6, 48.6, 31.8, 49.8, 33.6)
      curve(50.8, 35.4, 48.6, 36.8, 46.2, 35.6)
      curve(43.6, 34.2, 42.2, 30.4, 41.2, 25.8)
      // Belly into swinging hind legs
      curve(38.8, 24.4, 36.2, 24.4, 34.0, 26.2)
      // Near hind leg reaching down-forward
      curve(33.2, 28.4, 33.4, 31.2, 32.0, 32.8)
      curve(30.4, 34.4, 27.6, 33.8, 26.8, 31.4)
      bend(26.2, 29.8, 25.8, 28.6)
      // Far hind paw trailing slightly behind ankle
      curve(24.8, 31.4, 23.0, 32.8, 21.2, 31.8)
      curve(19.6, 30.8, 20.4, 28.2, 21.8, 25.8)
      bend(23.4, 22.6, 24.6, 18.2)
      // Gently arched tail
      curve(18.6, 18.0, 12.8, 19.2, 8.8, 21.5)
      curve(6.2, 22.8, 4.2, 20.6, 5.6, 18.6)
      curve(9.2, 14.4, 15.8, 13.0, 22.6, 12.2)
      curve(28.4, 9.0, 37.6, 8.2, 44.6, 11.8)
      bend(48.2, 13.4, 51.8, 14.6)
      fill()
    case 2: // Gathered arch: high back, horizontal tail, distinct tucked hind paws, planted front legs.
      start(51.6, 15.0)
      line(58.0, 23.2)
      // Planted near front leg with forward paw
      curve(54.2, 24.6, 53.0, 27.8, 53.6, 30.8)
      curve(55.0, 32.2, 54.8, 35.2, 52.0, 35.5)
      curve(49.4, 35.7, 48.0, 33.6, 47.6, 29.8)
      // Far front paw lifting slightly behind the near leg
      bend(47.2, 28.8, 46.6, 30.2)
      curve(46.0, 32.4, 44.0, 32.8, 43.4, 30.6)
      curve(42.8, 28.8, 43.2, 26.8, 42.2, 26.4)
      bend(41.4, 26.2, 41.0, 29.2)
      // Leading tucked hind paw
      curve(40.8, 32.6, 39.8, 34.8, 37.8, 34.6)
      curve(36.2, 34.4, 35.6, 32.8, 35.6, 31.0)
      bend(35.2, 30.2, 34.6, 31.2)
      // Trailing tucked hind paw with clean notch
      curve(34.0, 33.6, 32.6, 34.8, 30.8, 34.0)
      curve(29.2, 33.2, 29.8, 30.0, 29.8, 25.0)
      bend(29.6, 21.4, 27.4, 19.4)
      // Horizontal tail
      curve(21.4, 21.2, 14.0, 22.4, 8.6, 21.2)
      curve(5.6, 20.4, 5.2, 17.4, 8.2, 16.9)
      curve(13.6, 16.2, 20.4, 15.2, 26.4, 11.8)
      curve(31.8, 7.6, 40.4, 6.8, 46.2, 11.2)
      bend(49.0, 13.0, 51.6, 15.0)
      fill()
    case 3: // Push-off gather: head lifting, two tucked front paws, curved hind leg planting on ground.
      start(51.6, 14.2)
      line(58.0, 22.0)
      // Near tucked front paw curled under chest
      curve(54.4, 23.4, 52.8, 25.6, 52.2, 28.4)
      curve(51.6, 31.0, 49.0, 32.0, 46.8, 31.2)
      bend(46.0, 30.8, 45.6, 30.2)
      // Far tucked front paw peeking softly behind
      curve(44.4, 31.8, 42.0, 31.8, 41.4, 29.8)
      curve(41.0, 28.4, 42.2, 27.0, 43.2, 26.4)
      // Curved belly into planted hind leg
      curve(38.4, 25.8, 33.8, 28.0, 32.0, 31.6)
      // Near hind paw pressing off ground
      curve(34.0, 33.4, 34.2, 36.4, 31.2, 37.2)
      curve(28.0, 38.0, 25.2, 35.8, 24.4, 32.4)
      // Far hind hock/paw offset slightly behind
      bend(23.8, 31.4, 22.6, 32.6)
      curve(20.8, 33.8, 19.2, 32.0, 20.4, 29.6)
      curve(21.6, 27.4, 23.0, 25.6, 22.8, 23.8)
      // Trailing tail angled gently down-left
      curve(17.4, 25.2, 11.6, 26.6, 7.4, 26.6)
      curve(4.8, 26.6, 4.6, 24.0, 6.8, 22.9)
      curve(11.6, 21.0, 18.2, 20.0, 23.8, 17.0)
      curve(27.8, 13.0, 33.8, 10.8, 40.8, 12.6)
      bend(46.2, 14.2, 51.6, 14.2)
      fill()
    default: // Launch: body extending, front legs unfolding forward, hind legs driving back-down.
      start(52.0, 13.2)
      line(58.0, 21.0)
      // Leading front leg unfolding forward-down
      curve(55.8, 22.8, 57.2, 25.8, 58.6, 28.6)
      curve(59.8, 30.8, 58.0, 33.0, 55.6, 32.4)
      curve(53.4, 31.8, 51.4, 29.6, 49.8, 27.2)
      // Second front leg still half-folded beneath chest
      bend(49.0, 26.4, 48.2, 27.6)
      curve(47.4, 29.8, 45.4, 31.4, 43.4, 30.4)
      curve(41.8, 29.6, 42.0, 27.2, 43.2, 25.4)
      // Elongating belly into driving hind legs
      curve(38.8, 25.2, 34.4, 25.0, 30.8, 26.2)
      // Near hind leg driving straight back-down off ground
      curve(28.6, 28.4, 26.8, 31.8, 25.4, 34.6)
      curve(24.0, 37.0, 21.0, 37.0, 20.4, 34.6)
      curve(19.8, 32.6, 21.4, 29.8, 22.4, 27.4)
      // Far hind leg pushing back slightly behind near leg
      bend(21.2, 27.0, 19.6, 29.8)
      curve(18.0, 32.2, 15.8, 32.6, 15.0, 30.6)
      curve(14.2, 28.6, 16.4, 25.2, 19.8, 21.0)
      // Clear tail sweeping out above hind legs
      curve(15.0, 21.2, 10.2, 22.8, 7.0, 24.0)
      curve(4.6, 24.8, 3.6, 22.4, 5.2, 20.6)
      curve(9.2, 16.8, 15.6, 14.4, 22.6, 12.6)
      curve(29.0, 10.2, 36.2, 9.8, 43.4, 12.0)
      bend(47.8, 13.4, 52.0, 13.2)
      fill()
    }

    // Shared 3/4 rounded head with hollow pointed ears and vertical pill eyes.
    start(hx - 13.8, hy + 8.6)
    bend(hx - 12.4, hy + 3.0, hx - 9.2, hy + 0.5)
    bend(hx - 8.0, hy - 0.2, hx - 7.7, hy + 1.6)
    line(hx - 7.3, hy + 5.2)
    bend(hx - 5.9, hy + 2.0, hx - 3.8, hy + 0.3)
    bend(hx - 2.5, hy - 0.3, hx - 2.3, hy + 1.6)
    bend(hx - 2.0, hy + 4.1, hx - 1.9, hy + 6.4)
    curve(hx - 0.1, hy + 7.2, hx + 0.3, hy + 10.2, hx - 0.1, hy + 12.8)
    curve(hx - 0.6, hy + 16.2, hx - 4.2, hy + 18.4, hx - 8.6, hy + 18.0)
    bend(hx - 13.6, hy + 15.6, hx - 13.8, hy + 8.6)
    fill()

    cut(true)
    start(hx - 9.0, hy + 2.7)
    line(hx - 10.6, hy + 5.8)
    line(hx - 8.5, hy + 5.4)
    fill()

    start(hx - 3.9, hy + 2.4)
    line(hx - 5.3, hy + 5.4)
    line(hx - 3.5, hy + 5.1)
    fill()

    c.addPath(CGPath(
      roundedRect: CGRect(x: hx - 8.85, y: hy + 9.2, width: 2.3, height: 4.85),
      cornerWidth: 1.1, cornerHeight: 1.1, transform: nil))
    c.addPath(CGPath(
      roundedRect: CGRect(x: hx - 4.0, y: hy + 8.3, width: 2.2, height: 4.8),
      cornerWidth: 1.05, cornerHeight: 1.05, transform: nil))
    fill()
  }
}

extension Ink {
  func face(_ avatar: MenuAvatar, _ beat: MenuAvatar.Beat) {
    c.translateBy(x: 12, y: 0)
    switch avatar {
    case .kitten:
      c.translateBy(x: 0, y: -beat.motion * 0.85)
      kitten(flick: beat.flick)
      eyes(4.15, 11.4, radius: 1.72, beat.eyes)
      muzzle(y: 13.35, width: 1.72, nose: true)
    case .usagi:
      usagi(beat.motion, eyes: beat.eyes)
    case .hachi:
      let tilt = beat.motion
      c.translateBy(x: 0, y: 11.5)
      c.rotate(by: tilt * 0.125)
      c.translateBy(x: 0, y: -11.5 - 0.25 * tilt)
      hachi(tilt: tilt, eyes: beat.eyes)
    case .bear:
      let nod = beat.motion
      c.translateBy(x: 0, y: 10.2)
      c.rotate(by: nod * 0.065)
      c.translateBy(x: 0, y: -10.2 + nod * 0.25)
      bear(eyes: beat.eyes)
    default: break
    }
  }

  func kitten(flick: Double) {
    // Plump mochi-bun silhouette with soft rounded cat ears and attached flicking right ear.
    let tipX = 7.75 + 1.45 * flick, tipY = 2.6 + 1.65 * flick
    start(0, 18.85)
    curve(8.1, 18.85, 11.0, 15.65, 9.25, 9.35)
    curve(9.35, 6.45, 9.05 + 1.1 * flick, 3.6 + 1.25 * flick, tipX, tipY)
    bend(tipX - 0.85, tipY - 1.05, 3.8, 5.45)
    bend(0, 4.7, -3.8, 5.45)
    bend(-6.9, 1.55, -7.75, 2.6)
    curve(-9.05, 3.6, -9.35, 6.45, -9.25, 9.35)
    curve(-11.0, 15.65, -8.1, 18.85, 0, 18.85)
    fill()

    mirror { side in
      let t = side > 0 ? flick : 0
      cut(true)
      start(5.15, 6.25)
      bend(6.75 + 0.9 * t, 4.2 + 1.05 * t, 7.3 + 0.95 * t, 4.85 + 1.05 * t)
      line(7.55 + 0.35 * t, 7.15)
      fill()
      cut(false)
      // Two neat short whiskers staying cleanly inside the 24pt frame.
      start(8.85, 12.6)
      line(10.85, 12.15)
      stroke(0.85)
      start(8.75, 14.05)
      line(10.65, 14.55)
      stroke(0.85)
      cut(true)
      blush(6.35, 13.7, width: 0.66)
    }
  }

  func usagi(_ hop: Double, eyes eyeState: MenuAvatar.Beat.Eyes) {
    // Close-set upright plump ears with outer-edge inner tint over a round mochi face.
    let lift = max(-0.35, hop * 0.5)
    let len = 7.45 - max(hop, 0) * 0.45
    c.translateBy(x: 0, y: -lift)
    mirror { side in
      c.translateBy(x: 1.55, y: 7.95)
      c.rotate(by: 0.03 + 0.05 * hop * side)
      start(-1.35, 0)
      curve(-1.68, -len * 0.45, -1.55, -len * 0.94, 0, -len)
      curve(1.55, -len * 0.94, 1.72, -len * 0.45, 1.38, 0)
      fill()
      let inner = CGMutablePath()
      inner.move(to: CGPoint(x: 0.32, y: -len + 1.45))
      inner.addCurve(to: CGPoint(x: 0.35, y: -0.65), control1: CGPoint(x: -0.22, y: -len * 0.48), control2: CGPoint(x: -0.15, y: -1.0))
      inner.addCurve(to: CGPoint(x: 0.32, y: -len + 1.45), control1: CGPoint(x: 0.95, y: -1.1), control2: CGPoint(x: 1.08, y: -len * 0.48))
      cut(true)
      c.addPath(inner)
      fill()
      cut(false)
      c.setFillColor(gray: 0, alpha: 0.46)
      c.addPath(inner)
      fill()
      c.setFillColor(gray: 0, alpha: 1)
    }
    cut(true)
    start(0, 7.6 - len)
    line(0, 7.25)
    stroke(0.52)
    cut(false)

    start(0, 7.25)
    curve(5.85, 7.25, 9.15, 9.85, 9.15, 13.55)
    curve(9.15, 17.15, 5.7, 19.1, 0, 19.1)
    curve(-5.7, 19.1, -9.15, 17.15, -9.15, 13.55)
    curve(-9.15, 9.85, -5.85, 7.25, 0, 7.25)
    fill()

    // Signature Usagi long sweeping curved eyebrows and three cheek blush strokes.
    cut(true)
    mirror { _ in
      start(2.0, 9.35)
      curve(4.05, 9.25, 5.6, 10.45, 5.8, 12.1)
      stroke(0.54)
      for dx in [-0.82, 0.0, 0.82] {
        start(5.95 + dx + 0.16, 14.5 - 0.38)
        line(5.95 + dx - 0.16, 14.5 + 0.38)
        stroke(0.45)
      }
    }

    sparkleEyes(x: 3.0, y: 13.05, radius: 1.38, eyeState)

    // Always-open happy mouth with rounded tongue and delicate ω upper lip (no chin arc).
    let drop = max(0, hop) * 0.38
    cut(true)
    start(-1.16, 15.15)
    curve(-1.22, 17.65 + drop, 1.22, 17.65 + drop, 1.16, 15.15)
    fill()
    cut(false)
    c.setFillColor(gray: 0, alpha: 0.72)
    oval(0, 16.28 + drop * 0.55, 0.65, 0.62)
    c.setFillColor(gray: 0, alpha: 1)
    cut(true)
    start(0, 14.68)
    line(0, 15.05)
    stroke(0.54)
    start(-1.42, 14.95)
    bend(-0.71, 15.7, 0, 14.92)
    bend(0.71, 15.7, 1.42, 14.95)
    stroke(0.66)
  }

  func hachi(tilt: Double, eyes eyeState: MenuAvatar.Beat.Eyes) {
    // Round Chiikawa mochi head with plump cat ears and scalloped "八" blue fur cap.
    let head = CGMutablePath()
    head.move(to: CGPoint(x: 0, y: 19.0))
    head.addCurve(to: CGPoint(x: 9.65, y: 12.6), control1: CGPoint(x: 6.25, y: 19.0), control2: CGPoint(x: 9.9, y: 16.5))
    head.addCurve(to: CGPoint(x: 7.75, y: 6.55), control1: CGPoint(x: 9.5, y: 9.75), control2: CGPoint(x: 8.75, y: 7.85))
    head.addCurve(to: CGPoint(x: 3.0, y: 4.05), control1: CGPoint(x: 7.65, y: 1.85), control2: CGPoint(x: 6.15, y: 1.25))
    head.addQuadCurve(to: CGPoint(x: -3.0, y: 4.05), control: CGPoint(x: 0, y: 3.45))
    head.addCurve(to: CGPoint(x: -7.75, y: 6.55), control1: CGPoint(x: -6.15, y: 1.25), control2: CGPoint(x: -7.65, y: 1.85))
    head.addCurve(to: CGPoint(x: -9.65, y: 12.6), control1: CGPoint(x: -8.75, y: 7.85), control2: CGPoint(x: -9.5, y: 9.75))
    head.addCurve(to: CGPoint(x: 0, y: 19.0), control1: CGPoint(x: -9.9, y: 16.5), control2: CGPoint(x: -6.25, y: 19.0))
    head.closeSubpath()

    // Scalloped "八" hairline: crisp center peak sweeping out and slightly up to temples.
    let cap = CGMutablePath()
    cap.move(to: CGPoint(x: 0, y: 5.15))
    cap.addCurve(to: CGPoint(x: 8.75, y: 7.95), control1: CGPoint(x: 2.3, y: 7.85), control2: CGPoint(x: 5.9, y: 8.85))
    cap.addLine(to: CGPoint(x: 11, y: 7.95))
    cap.addLine(to: CGPoint(x: 11, y: 0))
    cap.addLine(to: CGPoint(x: -11, y: 0))
    cap.addLine(to: CGPoint(x: -11, y: 7.95))
    cap.addLine(to: CGPoint(x: -8.75, y: 7.95))
    cap.addCurve(to: CGPoint(x: 0, y: 5.15), control1: CGPoint(x: -5.9, y: 8.85), control2: CGPoint(x: -2.3, y: 7.85))
    cap.closeSubpath()

    c.addPath(head)
    fill()
    // Render the blue "八" fur cap at 50% template alpha with a crisp outer rim.
    c.saveGState()
    c.addPath(head)
    c.clip()
    cut(true)
    c.addPath(cap)
    fill()
    cut(false)
    c.setFillColor(gray: 0, alpha: 0.5)
    c.addPath(cap)
    fill()
    cut(true)
    mirror { _ in
      start(0, 5.15)
      curve(2.3, 7.85, 5.9, 8.85, 8.75, 7.95)
      stroke(0.55)
    }
    cut(false)
    c.addPath(cap)
    c.clip()
    c.addPath(head)
    stroke(1.45)
    c.restoreGState()

    // Tiny short floating dash eyebrows and three cheek blush strokes per side.
    cut(true)
    mirror { _ in
      start(2.65, 9.15)
      line(3.35, 9.32)
      stroke(0.54)
      for dx in [-0.88, 0.0, 0.88] {
        start(6.2 + dx + 0.16, 13.45 - 0.42)
        line(6.2 + dx - 0.16, 13.45 + 0.42)
        stroke(0.46)
      }
    }

    sparkleEyes(x: 3.35, y: 11.85, radius: 1.48, eyeState)

    // Open happy mouth with two cute little fangs tucked cleanly under an unbroken ω upper lip.
    let drop = 0.35 * tilt
    cut(true)
    start(-1.32, 14.35)
    curve(-1.38, 17.05 + drop, 1.38, 17.05 + drop, 1.32, 14.35)
    fill()

    // Bright tongue + two tiny fangs inside the dark mouth cavity, drawn before the ω lip.
    cut(false)
    c.setFillColor(gray: 0, alpha: 0.72)
    oval(0, 15.95 + drop * 0.6, 0.76, 0.62)
    c.setFillColor(gray: 0, alpha: 1)
    mirror { _ in
      start(0.46, 14.62)
      line(1.06, 14.52)
      line(0.82, 15.38)
      fill()
    }

    // Crisp unbroken nose and ω upper lip.
    cut(true)
    oval(0, 13.62, 0.4, 0.44)
    start(-1.62, 14.08)
    bend(-0.82, 14.92, 0, 14.04)
    bend(0.82, 14.92, 1.62, 14.08)
    stroke(0.68)
  }

  func bear(eyes eyeState: MenuAvatar.Beat.Eyes) {
    // Variable-weight hand-drawn Joke Bear ink contours traced from reference (evenOdd outline).
    func loop(_ data: [Double], into path: CGMutablePath) {
      path.move(to: CGPoint(x: data[0], y: data[1]))
      for i in stride(from: 2, to: data.count - 5, by: 6) {
        path.addCurve(
          to: CGPoint(x: data[i + 4], y: data[i + 5]),
          control1: CGPoint(x: data[i], y: data[i + 1]),
          control2: CGPoint(x: data[i + 2], y: data[i + 3]))
      }
      path.closeSubpath()
    }
    let outline = CGMutablePath()
    for part in [BearInk.outer, BearInk.faceHole, BearInk.rightEarHole, BearInk.leftEarHole] {
      loop(part, into: outline)
    }
    c.addPath(outline)
    c.fillPath(using: .evenOdd)
    // Dilate every edge uniformly so the hand-drawn thick/thin ratio stays intact at menu bar size.
    c.addPath(outline)
    stroke(0.4)

    let mouth = CGMutablePath()
    loop(BearInk.mouth, into: mouth)
    c.addPath(mouth)
    fill()
    c.addPath(mouth)
    stroke(0.26)

    if eyeState == .closed {
      start(-2.75, 8.58)
      bend(-2.15, 8.48, -1.52, 8.52)
      stroke(0.94)
      start(1.42, 8.52)
      bend(2.02, 8.48, 2.62, 8.58)
      stroke(0.94)
    } else {
      c.saveGState()
      if eyeState == .half {
        c.translateBy(x: 0, y: 8.53)
        c.scaleBy(x: 1, y: 0.45)
        c.translateBy(x: 0, y: -8.53)
      }
      let eyes = CGMutablePath()
      loop(BearInk.leftEye, into: eyes)
      loop(BearInk.rightEye, into: eyes)
      c.addPath(eyes)
      fill()
      c.addPath(eyes)
      stroke(0.22)
      c.restoreGState()
    }
  }

  func blush(_ x: Double, _ y: Double, width: Double = 0.66) {
    let step = width > 0.6 ? 0.62 : 0.5
    let dx = width > 0.6 ? 0.22 : 0.16
    let dy = width > 0.6 ? 0.44 : 0.34
    for offset in [-step, step] {
      start(x + offset + dx, y - dy)
      line(x + offset - dx, y + dy)
      stroke(width)
    }
  }

  func sparkleEyes(x: Double, y: Double, radius r: Double, _ state: MenuAvatar.Beat.Eyes) {
    mirror { side in
      cut(true)
      if state == .closed {
        let halfW = r * 0.85
        start(x - halfW, y + 0.18)
        bend(x, y - r * 0.78, x + halfW, y + 0.18)
        stroke(0.85)
      } else {
        oval(x, y, r, r * (state == .half ? 0.46 : 1.0))
        if state == .open {
          cut(false)
          oval(x - side * 0.08 * r, y - 0.36 * r, 0.43 * r, 0.38 * r)
          start(x - 0.44 * r, y + 0.52 * r)
          bend(x, y + 0.77 * r, x + 0.44 * r, y + 0.52 * r)
          stroke(0.24 * r)
        }
      }
    }
  }

  func eyes(_ x: Double, _ y: Double, radius: Double, _ state: MenuAvatar.Beat.Eyes) {
    mirror { side in
      cut(true)
      if state == .closed {
        let halfW = radius > 1.6 ? 1.25 : 1.15
        start(x - halfW, y + 0.18)
        bend(x, y - (radius > 1.6 ? 1.28 : 1.1), x + halfW, y + 0.18)
        stroke(radius > 1.6 ? 0.95 : 0.84)
      } else {
        oval(x, y, radius, radius * (state == .half ? 0.46 : 1.04))
        if state == .open {
          cut(false)
          oval(x - side * 0.26 * radius, y - radius * 0.28, radius * 0.42, radius * 0.4)
        }
      }
    }
  }

  func muzzle(y: Double, width: Double, nose: Bool, stroke lineWidth: Double = 0.84) {
    cut(true)
    if nose { oval(0, y - 0.28, 0.48, 0.34) }
    start(-width, y + 0.14)
    bend(-width * 0.48, y + 1.02, 0, y + 0.02)
    bend(width * 0.48, y + 1.02, width, y + 0.14)
    stroke(lineWidth)
  }
}

// Hand-drawn Joke Bear cubic loops (start x, y followed by control1, control2, end triples).
private enum BearInk {
  static let outer: [Double] = [
    6.64, 4.53, 7.29, 5.31, 8.18, 6.02, 8.73, 6.92, 9.12, 7.57, 9.36, 8.25,
    9.55, 8.98, 9.71, 9.61, 9.91, 10.26, 9.92, 10.92, 9.94, 11.42, 9.81, 11.89,
    9.75, 12.38, 9.59, 13.55, 9.33, 14.9, 8.65, 15.89, 8.4, 16.25, 8.06, 16.45,
    7.78, 16.76, 7.61, 16.95, 7.56, 17.18, 7.35, 17.35, 6.68, 17.89, 5.69, 18.22,
    4.86, 18.41, 3.31, 18.78, 1.81, 19.12, 0.21, 19, -0.13, 18.98, -0.45, 19.07,
    -0.78, 19.05, -1.28, 19.02, -1.76, 18.89, -2.25, 18.83, -2.82, 18.76, -3.42, 18.78,
    -3.98, 18.68, -6.42, 18.21, -8.8, 16.94, -9.63, 14.45, -9.94, 13.5, -9.91, 12.47,
    -9.9, 11.49, -9.88, 10.55, -9.66, 9.46, -9.32, 8.58, -8.72, 7.01, -7.74, 6,
    -6.59, 4.85, -6.85, 4.68, -7.17, 4.54, -7.34, 4.27, -7.93, 3.32, -7.34, 2.28,
    -6.32, 1.95, -5.81, 1.79, -5.36, 1.87, -4.88, 2.06, -4.59, 2.17, -4.18, 2.2,
    -4.06, 2.54, -3.96, 2.82, -4.17, 3.01, -4.16, 3.26, -4.16, 3.31, -4.07, 3.34,
    -4.07, 3.39, -2.58, 2.92, -1.06, 2.43, 0.52, 2.48, 1.73, 2.52, 2.97, 2.96,
    4.13, 3.2, 4.27, 2.35, 4.63, 1.65, 5.51, 1.36, 6.56, 1.01, 7.81, 1.92,
    7.54, 3.07, 7.41, 3.66, 7.02, 4.09, 6.64, 4.53,
  ]
  static let faceHole: [Double] = [
    -0.23, 3.13, -2.85, 3.62, -5.42, 4.35, -7.25, 6.45, -9.15, 8.62, -9.79, 11.88,
    -8.72, 14.58, -8.41, 15.36, -7.99, 16.08, -7.34, 16.63, -7.09, 16.85, -6.75, 16.86,
    -6.46, 17.04, -5.24, 17.81, -3.83, 17.94, -2.43, 18.11, -1.59, 18.2, -0.81, 18.36,
    0.04, 18.34, 2.45, 18.36, 5.46, 18.19, 7.34, 16.44, 8.36, 15.49, 8.73, 13.93,
    8.84, 12.59, 8.88, 12.09, 8.98, 11.61, 8.96, 11.1, 8.86, 8.92, 7.75, 6.91,
    6.17, 5.45, 5.13, 4.47, 3.61, 3.75, 2.23, 3.44, 1.43, 3.26, 0.57, 3.25,
    -0.23, 3.13,
  ]
  static let mouth: [Double] = [
    0.78, 10.96, 0.69, 11.37, 0.31, 12.62, 1.14, 12.57, 1.43, 12.56, 1.45, 12.2,
    1.73, 12.17, 1.81, 12.16, 1.87, 12.25, 1.94, 12.24, 1.93, 12.62, 2.15, 12.29,
    1.93, 12.69, 1.73, 13.07, 1.24, 13.21, 0.84, 13.1, 0.62, 13.05, 0.41, 12.83,
    0.16, 12.89, 0, 12.93, -0.12, 13.05, -0.28, 13.1, -0.79, 13.26, -1.28, 13.11,
    -1.62, 12.7, -1.7, 12.62, -1.88, 12.42, -1.86, 12.28, -1.85, 12.2, -1.74, 12.16,
    -1.73, 12.08, -1.64, 12.08, -1.58, 11.99, -1.5, 11.98, -1.11, 11.94, -1.01, 12.4,
    -0.69, 12.51, -0.34, 12.63, -0.54, 12.48, -0.24, 12.41, -0.22, 12.33, -0.15, 12.27,
    -0.14, 12.19, -0.09, 11.92, -0.27, 11.71, -0.35, 11.48, -0.51, 11.02, -0.35, 11.46,
    -0.37, 11.01, 0.1, 10.82, 0.3, 10.82, 0.78, 10.96,
  ]
  static let rightEarHole: [Double] = [
    5.54, 1.96, 5.08, 2.21, 4.88, 2.48, 4.89, 3, 4.98, 3.13, 5.09, 3.21,
    5.19, 3.33, 5.29, 3.46, 5.18, 3.6, 5.3, 3.73, 5.46, 3.91, 5.73, 4.03,
    5.93, 4.14, 5.97, 4.11, 6.03, 4.12, 6.06, 4.1, 6.18, 4.02, 6.25, 3.83,
    6.3, 3.71, 6.43, 3.42, 6.68, 3.05, 6.58, 2.72, 6.53, 2.54, 6.36, 2.35,
    6.23, 2.23, 6.05, 2.05, 5.78, 2.02, 5.54, 1.96,
  ]
  static let leftEarHole: [Double] = [
    -6.33, 2.59, -6.55, 2.77, -6.8, 2.99, -6.86, 3.29, -6.95, 3.69, -6.69, 4.29,
    -6.26, 4.37, -5.85, 4.43, -5.49, 4.13, -5.2, 3.91, -5.15, 3.57, -5.17, 3.21,
    -5.21, 2.87, -5.54, 2.62, -5.91, 2.57, -6.33, 2.59,
  ]
  static let leftEye: [Double] = [
    -2.16, 8.1, -2.03, 8.09, -2.01, 8.03, -1.87, 8.07, -1.32, 8.24, -1.85, 8.84,
    -2.07, 8.99, -2.45, 8.88, -2.92, 8.62, -2.43, 8.24, -2.27, 8.11, -2.34, 8.19,
    -2.16, 8.1,
  ]
  static let rightEye: [Double] = [
    2.51, 8.34, 2.51, 8.5, 2.56, 8.61, 2.47, 8.77, 2.23, 9.21, 1.71, 8.92,
    1.5, 8.66, 1.51, 8.53, 1.46, 8.5, 1.52, 8.37, 1.73, 7.89, 2.23, 8.12,
    2.51, 8.34,
  ]
}

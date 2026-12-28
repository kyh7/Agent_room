import AppKit

// The choice belongs to this Mac. Room events only drive the original BULE icon.
enum MenuAvatar: String, CaseIterable {
  case bule, runner, kitten, usagi, hachi

  var name: String {
    switch self {
    case .bule: return "BULE"
    case .runner: return "跑跑猫"
    case .kitten: return "糯米猫"
    case .usagi: return "乌萨奇"
    case .hachi: return "小八"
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
    ]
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
      usagi(beat.motion)
      eyes(3.25, 12.15, radius: 1.52, beat.eyes)
      muzzle(y: 14.05, width: 1.56, nose: false)
      // Playful open smile ("ya-ha!") at the peak of Usagi's hop.
      if beat.motion > 0.35 {
        let open = (beat.motion - 0.35) / 0.65
        cut(true)
        start(-0.92, 14.6)
        bend(0, 15.65 + 1.25 * open, 0.92, 14.6)
        fill()
      }
    case .hachi:
      let tilt = beat.motion
      c.translateBy(x: 0, y: 11.5)
      c.rotate(by: tilt * 0.125)
      c.translateBy(x: 0, y: -11.5 - 0.25 * tilt)
      hachi()
      eyes(3.35, 12.15, radius: 1.48, beat.eyes)
      muzzle(y: 14.05, width: 1.46, nose: true)
      if tilt > 0.45 {
        let open = (tilt - 0.45) / 0.55
        cut(true)
        start(-0.95, 14.55)
        bend(0, 15.55 + 1.2 * open, 0.95, 14.55)
        fill()
      }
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
      blush(6.35, 13.7)
    }
  }

  func usagi(_ hop: Double) {
    // Tall, close-set upright bunny ears over a plump round mochi face.
    let lift = max(-0.4, hop * 0.65)
    c.translateBy(x: 0, y: -lift)
    mirror { side in
      c.translateBy(x: 2.3, y: 7.45)
      c.rotate(by: 0.06 + 0.055 * hop * side)
      let length = 7.0 - max(hop, 0) * 0.55
      start(-1.52, 0)
      curve(-1.82, -length * 0.62, -1.32, -length, 0, -length)
      curve(1.36, -length, 1.82, -length * 0.58, 1.55, 0)
      fill()
      cut(true)
      start(0, -length + 1.6)
      line(0, -1.65)
      stroke(0.8)
    }
    start(0, 6.75)
    curve(6.35, 6.75, 9.45, 9.5, 9.45, 13.15)
    curve(9.45, 16.9, 5.75, 18.85, 0, 18.85)
    curve(-5.75, 18.85, -9.45, 16.9, -9.45, 13.15)
    curve(-9.45, 9.5, -6.35, 6.75, 0, 6.75)
    fill()
    cut(true)
    mirror { _ in
      // Signature short, carefree arched eyebrows directly above Usagi's eyes.
      start(2.15, 9.55)
      bend(3.35, 8.92, 4.55, 9.6)
      stroke(0.68)
      blush(5.85, 14.2)
    }
  }

  func hachi() {
    // Round Chiikawa-proportioned head with perky cat ears and iconic "八" parted bangs.
    start(0, 18.85)
    curve(6.4, 18.85, 9.85, 16.5, 9.7, 12.4)
    curve(9.65, 9.6, 8.65, 7.6, 7.8, 6.3)
    curve(7.7, 1.85, 6.5, 1.35, 3.25, 4.35)
    bend(0, 3.7, -3.25, 4.35)
    curve(-6.5, 1.35, -7.7, 1.85, -7.8, 6.3)
    curve(-8.65, 7.6, -9.65, 9.6, -9.7, 12.4)
    curve(-9.85, 16.5, -6.4, 18.85, 0, 18.85)
    fill()
    cut(true)
    mirror { _ in
      // Iconic "八" curtain-bang hairline sweeping smoothly from center forehead to temples.
      start(0, 4.95)
      curve(1.7, 6.95, 5.0, 8.0, 8.75, 8.05)
      stroke(0.95)
      // Gentle friendly eyebrows with clear breathing room beneath the bangs.
      start(2.4, 9.85)
      bend(3.35, 9.45, 4.3, 9.85)
      stroke(0.64)
      blush(5.9, 14.15)
    }
  }

  func blush(_ x: Double, _ y: Double) {
    for dx in [-0.62, 0.62] {
      start(x + dx + 0.22, y - 0.44)
      line(x + dx - 0.22, y + 0.44)
      stroke(0.66)
    }
  }

  func eyes(_ x: Double, _ y: Double, radius: Double, _ state: MenuAvatar.Beat.Eyes) {
    mirror { side in
      cut(true)
      if state == .closed {
        start(x - 1.25, y + 0.22)
        bend(x, y - 1.28, x + 1.25, y + 0.22)
        stroke(0.95)
      } else {
        oval(x, y, radius, radius * (state == .half ? 0.46 : 1.04))
        if state == .open {
          cut(false)
          oval(x - side * 0.25 * radius, y - radius * 0.28, radius * 0.42, radius * 0.4)
        }
      }
    }
  }

  func muzzle(y: Double, width: Double, nose: Bool) {
    cut(true)
    if nose { oval(0, y - 0.28, 0.48, 0.34) }
    start(-width, y + 0.22)
    bend(-width * 0.48, y + 1.18, 0, y + 0.05)
    bend(width * 0.48, y + 1.18, width, y + 0.22)
    stroke(0.84)
  }
}

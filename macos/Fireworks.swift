import AVFoundation
import AppKit
import SpriteKit

// MARK: - Pure Simulation & Choreography

enum FireworkShellStyle: CaseIterable {
  case peony
  case chrysanthemum
  case willow
  case doubleRing
}

struct FireworkColor: Equatable {
  let r, g, b: CGFloat

  var nsColor: NSColor {
    NSColor(srgbRed: r, green: g, blue: b, alpha: 1)
  }

  // BULE warm night palette: honey gold, coral, mint, sky, lavender, champagne.
  static let honey = FireworkColor(r: 1.00, g: 0.80, b: 0.42)
  static let coral = FireworkColor(r: 1.00, g: 0.50, b: 0.60)
  static let mint = FireworkColor(r: 0.45, g: 0.96, b: 0.83)
  static let sky = FireworkColor(r: 0.60, g: 0.79, b: 1.00)
  static let lavender = FireworkColor(r: 0.88, g: 0.64, b: 1.00)
  static let champagne = FireworkColor(r: 1.00, g: 0.95, b: 0.82)
  static let warmWhite = FireworkColor(r: 1.00, g: 0.98, b: 0.92)

  static let pairs: [(FireworkColor, FireworkColor)] = [
    (.honey, .champagne),
    (.coral, .honey),
    (.mint, .sky),
    (.lavender, .champagne),
    (.sky, .champagne),
    (.coral, .lavender),
  ]
}

struct FireworkRocket {
  var x, y: CGFloat
  var vx, vy: CGFloat
  let targetY: CGFloat
  let charge: CGFloat
  let primary: FireworkColor
  let secondary: FireworkColor
  let style: FireworkShellStyle
  var age: CGFloat = 0
  let flightTime: CGFloat
  var trailCarry: CGFloat = 0
}

enum FireworkParticleKind {
  case star
  case streak
  case ember
  case crackleSeed
}

struct FireworkParticle {
  var x, y: CGFloat
  var vx, vy: CGFloat
  var age: CGFloat
  let lifetime: CGFloat
  let drag: CGFloat
  let gravity: CGFloat
  let baseSize: CGFloat
  let color: FireworkColor
  let kind: FireworkParticleKind
  let flickerPhase: CGFloat
  let flickerSpeed: CGFloat
  var tailCarry: CGFloat = 0
}

struct FireworkFlash {
  let x, y: CGFloat
  var age: CGFloat = 0
  let lifetime: CGFloat
  let maxRadius: CGFloat
  let color: FireworkColor
}

struct FireworkAudioCue: Equatable {
  enum Kind: Equatable { case launch, burst, crackle }
  let kind: Kind
  let pan: Float
  let intensity: Float
}

struct CelebrationShot {
  let delay: TimeInterval
  let nx, ny: CGFloat
  let charge: CGFloat
  let style: FireworkShellStyle
  let primary: FireworkColor
  let secondary: FireworkColor
}

/// Deterministic, headless-testable firework particle physics.
final class FireworkSimulation {
  static let maxRockets = 14
  static let maxParticles = 960
  static let maxHoldDuration: CGFloat = 1.45

  private(set) var rockets: [FireworkRocket] = []
  private(set) var particles: [FireworkParticle] = []
  private(set) var flashes: [FireworkFlash] = []
  private var paletteIndex = 0

  var isActive: Bool {
    !rockets.isEmpty || !particles.isEmpty || !flashes.isEmpty
  }

  static func normalizedCharge(holdDuration: TimeInterval) -> CGFloat {
    let clamped = max(0, CGFloat(holdDuration) - 0.14)
    let linear = min(1, clamped / maxHoldDuration)
    return 1 - pow(1 - linear, 1.65)
  }

  static let celebrationSalvo: [CelebrationShot] = [
    CelebrationShot(
      delay: 0.00, nx: 0.27, ny: 0.66, charge: 0.36, style: .chrysanthemum,
      primary: .honey, secondary: .champagne),
    CelebrationShot(
      delay: 0.44, nx: 0.73, ny: 0.70, charge: 0.42, style: .peony,
      primary: .coral, secondary: .honey),
    CelebrationShot(
      delay: 1.02, nx: 0.41, ny: 0.76, charge: 0.56, style: .chrysanthemum,
      primary: .mint, secondary: .sky),
    CelebrationShot(
      delay: 1.56, nx: 0.61, ny: 0.72, charge: 0.62, style: .doubleRing,
      primary: .lavender, secondary: .champagne),
    CelebrationShot(
      delay: 2.34, nx: 0.23, ny: 0.62, charge: 0.45, style: .peony,
      primary: .sky, secondary: .champagne),
    CelebrationShot(
      delay: 2.48, nx: 0.77, ny: 0.64, charge: 0.48, style: .peony,
      primary: .coral, secondary: .lavender),
    CelebrationShot(
      delay: 3.16, nx: 0.50, ny: 0.78, charge: 1.00, style: .willow,
      primary: .honey, secondary: .champagne),
  ]

  @discardableResult
  func launch(
    target: CGPoint,
    bounds: CGSize,
    charge rawCharge: CGFloat,
    style forcedStyle: FireworkShellStyle? = nil,
    colors: (FireworkColor, FireworkColor)? = nil
  ) -> FireworkAudioCue {
    let charge = min(1, max(0, rawCharge))
    let clampedX = min(max(target.x, 36), max(36, bounds.width - 36))
    let clampedY = min(max(target.y, 90), max(90, bounds.height - 48))
    let startX = clampedX + CGFloat.random(in: -36...36)
    let startY: CGFloat = 12
    let dy = max(48, clampedY - startY)
    let flight = min(0.58, max(0.24, 0.20 + (dy / max(bounds.height, 480)) * 0.40))
    let rocketGravity: CGFloat = 520
    let vx = (clampedX - startX) / flight
    let vy = (dy + 0.5 * rocketGravity * flight * flight) / flight

    let pair: (FireworkColor, FireworkColor)
    if let colors {
      pair = colors
    } else {
      pair = FireworkColor.pairs[paletteIndex % FireworkColor.pairs.count]
      paletteIndex += 1
    }

    let style: FireworkShellStyle
    if let forcedStyle {
      style = forcedStyle
    } else if charge >= 0.72 {
      style = Bool.random() ? .doubleRing : .willow
    } else if charge >= 0.35 {
      style = [.chrysanthemum, .doubleRing, .willow].randomElement()!
    } else {
      style = [.peony, .chrysanthemum, .willow].randomElement()!
    }

    if rockets.count >= Self.maxRockets { rockets.removeFirst() }
    rockets.append(
      FireworkRocket(
        x: startX, y: startY, vx: vx, vy: vy, targetY: clampedY, charge: charge,
        primary: pair.0, secondary: pair.1, style: style, flightTime: flight))

    let pan = Self.panFor(x: clampedX, width: bounds.width)
    return FireworkAudioCue(kind: .launch, pan: pan, intensity: Float(0.55 + 0.45 * charge))
  }

  func step(dt rawDt: CGFloat, bounds: CGSize) -> [FireworkAudioCue] {
    let dt = min(max(rawDt, 0), 1 / 20)
    guard dt > 0 else { return [] }
    var cues: [FireworkAudioCue] = []
    let rocketGravity: CGFloat = 520

    var nextRockets: [FireworkRocket] = []
    nextRockets.reserveCapacity(rockets.count)
    for var r in rockets {
      r.age += dt
      r.x += r.vx * dt
      r.y += r.vy * dt - 0.5 * rocketGravity * dt * dt
      r.vy -= rocketGravity * dt

      r.trailCarry += dt * (44 + 24 * r.charge)
      while r.trailCarry >= 1 {
        r.trailCarry -= 1
        appendParticle(
          FireworkParticle(
            x: r.x + CGFloat.random(in: -2.5...2.5),
            y: r.y + CGFloat.random(in: -2.5...2.5),
            vx: -r.vx * 0.14 + CGFloat.random(in: -22...22),
            vy: -r.vy * 0.12 + CGFloat.random(in: -30...8),
            age: 0,
            lifetime: CGFloat.random(in: 0.22...0.42),
            drag: 3.4,
            gravity: 160,
            baseSize: CGFloat.random(in: 4.5...7.5) + r.charge * 2.2,
            color: .champagne,
            kind: .ember,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 18...28)))
      }

      if r.age >= r.flightTime {
        burst(rocket: r, bounds: bounds, cues: &cues)
      } else {
        nextRockets.append(r)
      }
    }
    rockets = nextRockets

    var spawned: [FireworkParticle] = []
    var crackleTriggered = false
    var crackleX: CGFloat = 0
    var nextParticles: [FireworkParticle] = []
    nextParticles.reserveCapacity(particles.count)

    for var p in particles {
      p.age += dt
      if p.age >= p.lifetime {
        if p.kind == .crackleSeed {
          crackleTriggered = true
          crackleX = p.x
          for _ in 0..<5 {
            let a = CGFloat.random(in: 0...(2 * .pi))
            let s = CGFloat.random(in: 24...86)
            spawned.append(
              FireworkParticle(
                x: p.x, y: p.y, vx: cos(a) * s, vy: sin(a) * s, age: 0,
                lifetime: CGFloat.random(in: 0.20...0.38), drag: 4.2, gravity: 140,
                baseSize: CGFloat.random(in: 4.5...7.5), color: .warmWhite, kind: .ember,
                flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
                flickerSpeed: CGFloat.random(in: 28...42)))
          }
        }
        continue
      }

      let damp = exp(-p.drag * dt)
      p.vx *= damp
      p.vy = p.vy * damp - p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt

      if p.kind == .streak && p.age < p.lifetime * 0.72 {
        p.tailCarry += dt * 16
        if p.tailCarry >= 1 {
          p.tailCarry -= 1
          spawned.append(
            FireworkParticle(
              x: p.x, y: p.y,
              vx: p.vx * 0.08 + CGFloat.random(in: -10...10),
              vy: p.vy * 0.08 + CGFloat.random(in: -10...10),
              age: 0, lifetime: CGFloat.random(in: 0.24...0.45), drag: 3.8, gravity: 90,
              baseSize: max(3.5, p.baseSize * 0.48), color: .champagne, kind: .ember,
              flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
              flickerSpeed: CGFloat.random(in: 16...26)))
        }
      }

      nextParticles.append(p)
    }

    particles = nextParticles
    for s in spawned { appendParticle(s) }
    if crackleTriggered {
      cues.append(
        FireworkAudioCue(
          kind: .crackle, pan: Self.panFor(x: crackleX, width: bounds.width), intensity: 0.65))
    }

    flashes = flashes.compactMap { flash in
      var f = flash
      f.age += dt
      return f.age < f.lifetime ? f : nil
    }

    return cues
  }

  func reset() {
    rockets.removeAll(keepingCapacity: false)
    particles.removeAll(keepingCapacity: false)
    flashes.removeAll(keepingCapacity: false)
  }

  private func burst(rocket r: FireworkRocket, bounds: CGSize, cues: inout [FireworkAudioCue]) {
    let scale = 0.82 + 0.92 * r.charge
    let baseRadius = 155 * scale
    let count = Int((46 + 68 * r.charge).rounded())

    flashes.append(
      FireworkFlash(
        x: r.x, y: r.y, lifetime: 0.42 + 0.16 * r.charge, maxRadius: baseRadius * 1.15,
        color: r.primary))
    flashes.append(
      FireworkFlash(
        x: r.x, y: r.y, lifetime: 0.22 + 0.06 * r.charge, maxRadius: baseRadius * 0.45,
        color: .warmWhite))

    let goldenAngle: CGFloat = 2.39996323
    switch r.style {
    case .peony:
      for i in 0..<count {
        let u = (CGFloat(i) + 0.5) / CGFloat(count)
        let ring = sqrt(max(0, 1 - pow(1 - 2 * u, 2)))
        let angle = CGFloat(i) * goldenAngle + CGFloat.random(in: -0.14...0.14)
        let speed = baseRadius * (0.48 + 0.64 * ring) * CGFloat.random(in: 0.88...1.12)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 1.05...1.65) + 0.35 * r.charge,
            drag: 1.65, gravity: 175,
            baseSize: CGFloat.random(in: 9...14) * (0.85 + 0.32 * r.charge),
            color: i % 5 == 0 ? r.secondary : r.primary, kind: .star,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 15...24)))
      }

    case .chrysanthemum:
      let stars = Int(Double(count) * 0.92)
      for i in 0..<stars {
        let angle = (CGFloat(i) / CGFloat(stars)) * 2 * .pi + CGFloat.random(in: -0.06...0.06)
        let shellLayer: CGFloat = i % 3 == 0 ? 0.66 : 1.0
        let speed = baseRadius * 1.18 * shellLayer * CGFloat.random(in: 0.90...1.10)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 1.25...1.85) + 0.38 * r.charge,
            drag: 1.48, gravity: 165,
            baseSize: CGFloat.random(in: 10...15) * (0.88 + 0.30 * r.charge),
            color: i % 3 == 0 ? r.secondary : r.primary, kind: .streak,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 16...24)))
      }

    case .willow:
      let strands = Int(Double(count) * 0.85)
      for i in 0..<strands {
        let angle = (CGFloat(i) / CGFloat(strands)) * 2 * .pi + CGFloat.random(in: -0.08...0.08)
        let speed = baseRadius * CGFloat.random(in: 0.56...1.06)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed + 30,
            age: 0, lifetime: CGFloat.random(in: 1.75...2.45) + 0.45 * r.charge,
            drag: 1.15, gravity: 245,
            baseSize: CGFloat.random(in: 9...13) * (0.90 + 0.25 * r.charge),
            color: i % 4 == 0 ? .champagne : .honey, kind: .streak,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 14...22)))
      }

    case .doubleRing:
      let outer = Int(Double(count) * 0.65)
      let inner = max(18, count - outer)
      for i in 0..<outer {
        let angle = (CGFloat(i) / CGFloat(outer)) * 2 * .pi + CGFloat.random(in: -0.04...0.04)
        let speed = baseRadius * 1.16 * CGFloat.random(in: 0.94...1.06)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 1.35...1.95) + 0.35 * r.charge,
            drag: 1.45, gravity: 170,
            baseSize: CGFloat.random(in: 10...14) * (0.88 + 0.28 * r.charge),
            color: r.primary, kind: .streak,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 16...24)))
      }
      for i in 0..<inner {
        let angle = (CGFloat(i) / CGFloat(inner)) * 2 * .pi + 0.12
        let speed = baseRadius * 0.56 * CGFloat.random(in: 0.92...1.08)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 0.95...1.45) + 0.25 * r.charge,
            drag: 1.85, gravity: 145,
            baseSize: CGFloat.random(in: 9...12.5),
            color: r.secondary, kind: .star,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 18...26)))
      }
    }

    // High-charge bursts add crackling secondary micro-pops.
    if r.charge >= 0.55 {
      let seeds = Int((6 + 10 * (r.charge - 0.55) / 0.45).rounded())
      for i in 0..<seeds {
        let angle = (CGFloat(i) / CGFloat(seeds)) * 2 * .pi + CGFloat.random(in: -0.25...0.25)
        let speed = baseRadius * CGFloat.random(in: 0.65...1.12)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 0.55...0.95), drag: 1.5, gravity: 180,
            baseSize: 6.5, color: .warmWhite, kind: .crackleSeed,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)), flickerSpeed: 26))
      }
    }

    cues.append(
      FireworkAudioCue(
        kind: .burst, pan: Self.panFor(x: r.x, width: bounds.width),
        intensity: Float(0.62 + 0.38 * r.charge)))
  }

  private func appendParticle(_ particle: FireworkParticle) {
    if particles.count >= Self.maxParticles {
      particles.removeFirst()
    }
    particles.append(particle)
  }

  static func panFor(x: CGFloat, width: CGFloat) -> Float {
    guard width > 0 else { return 0 }
    let n = Float(min(1, max(0, x / width)))
    return (n * 2 - 1) * 0.72
  }
}

// MARK: - Procedural Audio Synthesizer

/// Lazily initialized AVAudioEngine synthesizer; stops hardware engine automatically when idle.
final class FireworkAudio {
  private static let sampleRate: Double = 44_100
  private var engine: AVAudioEngine?
  private var players: [AVAudioPlayerNode] = []
  private var nextVoice = 0
  private var launchBuffer: AVAudioPCMBuffer?
  private var burstBuffer: AVAudioPCMBuffer?
  private var crackleBuffer: AVAudioPCMBuffer?
  private var idleWorkItem: DispatchWorkItem?

  var volume: Float = 0.65 {
    didSet {
      volume = min(1, max(0, volume))
      engine?.mainMixerNode.outputVolume = muted ? 0 : volume
      if !isAudible { stop() }
    }
  }

  var muted = false {
    didSet {
      engine?.mainMixerNode.outputVolume = muted ? 0 : volume
      if !isAudible { stop() }
    }
  }

  var isAudible: Bool { !muted && volume > 0.005 }
  var isRunning: Bool { engine?.isRunning == true }

  func play(_ cue: FireworkAudioCue) {
    guard isAudible else { return }
    guard ensureEngine() else { return }
    guard !players.isEmpty else { return }

    let buffer: AVAudioPCMBuffer?
    let baseGain: Float
    switch cue.kind {
    case .launch:
      buffer = launchBuffer
      baseGain = 0.42
    case .burst:
      buffer = burstBuffer
      baseGain = 0.85
    case .crackle:
      buffer = crackleBuffer
      baseGain = 0.48
    }
    guard let buffer else { return }

    let player = players[nextVoice % players.count]
    nextVoice += 1
    player.stop()
    player.pan = cue.pan
    player.volume = min(1, baseGain * cue.intensity)
    player.scheduleBuffer(buffer, at: nil, options: [], completionHandler: nil)
    if !player.isPlaying { player.play() }
    scheduleIdleStop()
  }

  func stop() {
    idleWorkItem?.cancel()
    idleWorkItem = nil
    for p in players { p.stop() }
    engine?.stop()
    engine = nil
    players.removeAll(keepingCapacity: false)
  }

  private func scheduleIdleStop() {
    idleWorkItem?.cancel()
    let item = DispatchWorkItem { [weak self] in self?.stop() }
    idleWorkItem = item
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.6, execute: item)
  }

  private func ensureEngine() -> Bool {
    if let engine, engine.isRunning { return true }
    let format = AVAudioFormat(standardFormatWithSampleRate: Self.sampleRate, channels: 2)!
    if launchBuffer == nil { launchBuffer = Self.makeLaunchBuffer(format: format) }
    if burstBuffer == nil { burstBuffer = Self.makeBurstBuffer(format: format) }
    if crackleBuffer == nil { crackleBuffer = Self.makeCrackleBuffer(format: format) }

    let newEngine = AVAudioEngine()
    var voices: [AVAudioPlayerNode] = []
    for _ in 0..<8 {
      let node = AVAudioPlayerNode()
      newEngine.attach(node)
      newEngine.connect(node, to: newEngine.mainMixerNode, format: format)
      voices.append(node)
    }
    newEngine.mainMixerNode.outputVolume = muted ? 0 : volume
    do {
      try newEngine.start()
      engine = newEngine
      players = voices
      return true
    } catch {
      newEngine.stop()
      return false
    }
  }

  static func makeLaunchBuffer(format: AVAudioFormat) -> AVAudioPCMBuffer {
    let count = Int(sampleRate * 0.42)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]
    var state: UInt64 = 0x5EED_1A04
    var lp: Float = 0
    var hp: Float = 0
    for i in 0..<count {
      let t = Float(i) / Float(sampleRate)
      let progress = Float(i) / Float(count)
      let env = sin(progress * .pi) * pow(1 - progress, 0.45)
      let white = nextNoise(&state)
      let cutoff = 0.06 + 0.24 * progress
      lp += (white - lp) * cutoff
      hp += (lp - hp) * 0.03
      let whistle = sin(2 * .pi * (560 + 820 * progress) * t) * 0.06 * env
      let sample = ((lp - hp) * 0.42 * env + whistle)
      left[i] = sample
      right[i] = sample * 0.96
    }
    return buffer
  }

  static func makeBurstBuffer(format: AVAudioFormat) -> AVAudioPCMBuffer {
    let count = Int(sampleRate * 0.95)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]
    var state: UInt64 = 0xB00B_7711
    var low: Float = 0
    var mid: Float = 0
    var phase: Float = 0
    for i in 0..<count {
      let t = Float(i) / Float(sampleRate)
      let attack = min(1, t / 0.008)
      let thumpEnv = attack * exp(-t * 7.8)
      let freq = 34 + 84 * exp(-t * 14)
      phase += 2 * .pi * freq / Float(sampleRate)
      let sub = sin(phase) * thumpEnv * 0.62

      let n = nextNoise(&state)
      low += (n - low) * 0.09
      mid += (n - mid) * 0.28
      let shock = low * attack * exp(-t * 4.4) * 0.72
      let air = (mid - low) * attack * exp(-t * 6.8) * 0.34
      let s = tanh((sub + shock + air) * 1.15) * 0.85
      left[i] = s
      right[i] = s * 0.98
    }
    return buffer
  }

  static func makeCrackleBuffer(format: AVAudioFormat) -> AVAudioPCMBuffer {
    let count = Int(sampleRate * 0.58)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]
    var state: UInt64 = 0xC4AC_9921
    var bp: Float = 0
    var prev: Float = 0
    for i in 0..<count {
      let progress = Float(i) / Float(count)
      let env = sin(progress * .pi)
      let r = abs(nextNoise(&state))
      let pop: Float = r > 0.986 ? nextNoise(&state) * 1.35 : 0
      let raw = pop + nextNoise(&state) * 0.04
      bp += (raw - bp) * 0.45
      let crisp = (bp - prev) * 0.9
      prev = bp * 0.65
      let s = tanh(crisp * env * 1.4) * 0.55
      left[i] = s
      right[i] = s * (i % 2 == 0 ? 0.92 : 1.0)
    }
    return buffer
  }

  private static func nextNoise(_ state: inout UInt64) -> Float {
    state = state &* 6364136223846793005 &+ 1442695040888963407
    let bits = Int32(truncatingIfNeeded: state >> 33)
    return Float(bits) / Float(Int32.max)
  }
}

// MARK: - Runtime CoreGraphics Textures

private struct FireworkTextures {
  let spark: SKTexture
  let glow: SKTexture
  let streak: SKTexture
  let ring: SKTexture

  init() {
    spark = Self.makeRadial(size: 64, coreStop: 0.28, midAlpha: 0.78)
    glow = Self.makeRadial(size: 128, coreStop: 0.08, midAlpha: 0.30)
    streak = Self.makeStreak(width: 72, height: 22)
    ring = Self.makeRing(size: 128)
  }

  private static func makeRadial(size: Int, coreStop: CGFloat, midAlpha: CGFloat) -> SKTexture {
    let image = NSImage(size: NSSize(width: size, height: size), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let space = CGColorSpaceCreateDeviceRGB()
      let colors = [
        NSColor(white: 1, alpha: 1).cgColor,
        NSColor(white: 1, alpha: midAlpha).cgColor,
        NSColor(white: 1, alpha: 0).cgColor,
      ] as CFArray
      let locations: [CGFloat] = [0, coreStop, 1]
      guard let grad = CGGradient(colorsSpace: space, colors: colors, locations: locations) else {
        return false
      }
      let center = CGPoint(x: rect.midX, y: rect.midY)
      ctx.drawRadialGradient(
        grad, startCenter: center, startRadius: 0, endCenter: center, endRadius: rect.width / 2,
        options: [])
      return true
    }
    return SKTexture(image: image)
  }

  private static func makeStreak(width: Int, height: Int) -> SKTexture {
    let image = NSImage(size: NSSize(width: width, height: height), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let space = CGColorSpaceCreateDeviceRGB()
      let head = CGPoint(x: rect.width * 0.78, y: rect.midY)
      // Tapered luminous tail behind the hot spark head.
      let tailGrad = CGGradient(
        colorsSpace: space,
        colors: [
          NSColor(white: 1, alpha: 0).cgColor,
          NSColor(white: 1, alpha: 0.62).cgColor,
          NSColor(white: 1, alpha: 0.96).cgColor,
        ] as CFArray,
        locations: [0, 0.58, 1])!
      ctx.saveGState()
      let path = CGMutablePath()
      path.move(to: CGPoint(x: 2, y: rect.midY))
      path.addQuadCurve(
        to: CGPoint(x: head.x, y: rect.midY + rect.height * 0.34),
        control: CGPoint(x: rect.width * 0.45, y: rect.midY + rect.height * 0.24))
      path.addArc(
        center: head, radius: rect.height * 0.34, startAngle: .pi / 2, endAngle: -.pi / 2,
        clockwise: true)
      path.addQuadCurve(
        to: CGPoint(x: 2, y: rect.midY),
        control: CGPoint(x: rect.width * 0.45, y: rect.midY - rect.height * 0.24))
      path.closeSubpath()
      ctx.addPath(path)
      ctx.clip()
      ctx.drawLinearGradient(
        tailGrad, start: CGPoint(x: 0, y: rect.midY), end: CGPoint(x: rect.maxX, y: rect.midY),
        options: [])
      ctx.restoreGState()

      let headGrad = CGGradient(
        colorsSpace: space,
        colors: [NSColor(white: 1, alpha: 1).cgColor, NSColor(white: 1, alpha: 0).cgColor]
          as CFArray,
        locations: [0, 1])!
      ctx.drawRadialGradient(
        headGrad, startCenter: head, startRadius: 0, endCenter: head, endRadius: rect.height * 0.48,
        options: [])
      return true
    }
    return SKTexture(image: image)
  }

  private static func makeRing(size: Int) -> SKTexture {
    let image = NSImage(size: NSSize(width: size, height: size), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let inset = rect.insetBy(dx: 14, dy: 14)
      ctx.setStrokeColor(NSColor(white: 1, alpha: 0.92).cgColor)
      ctx.setLineWidth(3.0)
      ctx.setShadow(offset: .zero, blur: 8, color: NSColor(white: 1, alpha: 0.85).cgColor)
      ctx.strokeEllipse(in: inset)
      return true
    }
    return SKTexture(image: image)
  }
}

// MARK: - SpriteKit Scene & Interactive View

private final class FireworkScene: SKScene {
  let simulation = FireworkSimulation()
  private let textures = FireworkTextures()
  private var lastUpdate: TimeInterval = 0
  private var rocketPool: [SKSpriteNode] = []
  private var particlePool: [SKSpriteNode] = []
  private var flashPool: [SKSpriteNode] = []
  private let chargeRing: SKSpriteNode
  private let chargeCore: SKSpriteNode
  private var chargeOrigin: CGPoint?
  private var chargeStart: TimeInterval = 0

  var onAudioCue: ((FireworkAudioCue) -> Void)?
  var onIdle: (() -> Void)?
  var hasPendingWork = false

  override init(size: CGSize) {
    chargeRing = SKSpriteNode(texture: textures.ring)
    chargeCore = SKSpriteNode(texture: textures.spark)
    super.init(size: size)
    backgroundColor = .clear
    scaleMode = .resizeFill

    chargeRing.isHidden = true
    chargeRing.zPosition = 20
    chargeRing.color = FireworkColor.honey.nsColor
    chargeRing.colorBlendFactor = 1
    addChild(chargeRing)

    chargeCore.isHidden = true
    chargeCore.zPosition = 21
    chargeCore.color = FireworkColor.warmWhite.nsColor
    chargeCore.colorBlendFactor = 1
    chargeCore.size = CGSize(width: 14, height: 14)
    addChild(chargeCore)
  }

  required init?(coder aDecoder: NSCoder) { nil }

  func beginCharge(at point: CGPoint) {
    chargeOrigin = point
    chargeStart = CACurrentMediaTime()
  }

  func updateCharge(to point: CGPoint) {
    guard chargeOrigin != nil else { return }
    chargeOrigin = point
  }

  func releaseCharge(at point: CGPoint) {
    guard chargeOrigin != nil else { return }
    let held = CACurrentMediaTime() - chargeStart
    chargeOrigin = nil
    chargeRing.isHidden = true
    chargeCore.isHidden = true
    let charge = FireworkSimulation.normalizedCharge(holdDuration: held)
    launch(at: point, charge: charge)
  }

  func cancelCharge() {
    chargeOrigin = nil
    chargeRing.isHidden = true
    chargeCore.isHidden = true
  }

  func launch(
    at point: CGPoint,
    charge: CGFloat,
    style: FireworkShellStyle? = nil,
    colors: (FireworkColor, FireworkColor)? = nil
  ) {
    let cue = simulation.launch(
      target: point, bounds: size, charge: charge, style: style, colors: colors)
    onAudioCue?(cue)
  }

  override func update(_ currentTime: TimeInterval) {
    let dt: CGFloat = lastUpdate > 0 ? CGFloat(currentTime - lastUpdate) : 1 / 60
    lastUpdate = currentTime

    let cues = simulation.step(dt: dt, bounds: size)
    for cue in cues { onAudioCue?(cue) }

    syncChargeRing(now: CACurrentMediaTime())
    syncFlashes()
    syncRockets()
    syncParticles()

    if !simulation.isActive && chargeOrigin == nil && !hasPendingWork {
      onIdle?()
    }
  }

  private func syncChargeRing(now: TimeInterval) {
    guard let origin = chargeOrigin else {
      chargeRing.isHidden = true
      chargeCore.isHidden = true
      return
    }
    let held = now - chargeStart
    guard held >= 0.12 else { return }
    let charge = FireworkSimulation.normalizedCharge(holdDuration: held)
    let pulse = 1 + 0.06 * sin(CGFloat(held) * 11)
    let diameter = (28 + 56 * charge) * pulse
    chargeRing.isHidden = false
    chargeRing.position = origin
    chargeRing.size = CGSize(width: diameter, height: diameter)
    chargeRing.alpha = min(0.88, 0.35 + 0.55 * charge)

    chargeCore.isHidden = false
    chargeCore.position = origin
    let coreSize = 10 + 16 * charge
    chargeCore.size = CGSize(width: coreSize, height: coreSize)
    chargeCore.alpha = 0.5 + 0.5 * charge
  }

  private func syncFlashes() {
    ensurePool(&flashPool, count: simulation.flashes.count, texture: textures.glow, z: 2)
    for (i, f) in simulation.flashes.enumerated() {
      let node = flashPool[i]
      let p = min(1, f.age / f.lifetime)
      let ease = 1 - pow(1 - p, 2.6)
      let diameter = f.maxRadius * (0.45 + 1.45 * ease)
      node.isHidden = false
      node.position = CGPoint(x: f.x, y: f.y)
      node.size = CGSize(width: diameter, height: diameter)
      node.color = f.color.nsColor
      node.colorBlendFactor = 0.82
      node.blendMode = .alpha
      node.alpha = pow(1 - p, 2.1) * 0.44
    }
    hideTail(flashPool, from: simulation.flashes.count)
  }

  private func syncRockets() {
    ensurePool(&rocketPool, count: simulation.rockets.count, texture: textures.streak, z: 8)
    for (i, r) in simulation.rockets.enumerated() {
      let node = rocketPool[i]
      node.isHidden = false
      node.position = CGPoint(x: r.x, y: r.y)
      let len = 24 + 14 * r.charge
      node.size = CGSize(width: len, height: 8 + 3 * r.charge)
      node.zRotation = atan2(r.vy, r.vx)
      node.color = FireworkColor.warmWhite.nsColor
      node.colorBlendFactor = 0.5
      node.alpha = 0.96
    }
    hideTail(rocketPool, from: simulation.rockets.count)
  }

  private func syncParticles() {
    ensurePool(&particlePool, count: simulation.particles.count, texture: textures.spark, z: 10)
    for (i, p) in simulation.particles.enumerated() {
      let node = particlePool[i]
      let t = min(1, p.age / p.lifetime)
      let fade: CGFloat
      if t < 0.08 {
        fade = t / 0.08
      } else {
        fade = pow(1 - (t - 0.08) / 0.92, 1.55)
      }
      // Natural ember shimmer in the final third of life.
      let shimmer: CGFloat =
        t > 0.58
        ? (0.64 + 0.36 * sin(p.age * p.flickerSpeed + p.flickerPhase))
        : 1.0
      let alpha = max(0, min(1, fade * shimmer))

      node.isHidden = false
      node.position = CGPoint(x: p.x, y: p.y)
      node.color = p.color.nsColor
      // Hot incandescent center early, saturated tint as the star cools.
      node.colorBlendFactor = min(0.95, 0.28 + 0.72 * t)
      node.alpha = alpha
      node.blendMode = .alpha

      if p.kind == .streak {
        if node.texture !== textures.streak { node.texture = textures.streak }
        let speed = hypot(p.vx, p.vy)
        let length = max(p.baseSize * 1.15, min(p.baseSize * 3.6, speed * 0.14))
        let thickness = max(3, p.baseSize * (0.48 + 0.35 * (1 - t)))
        node.size = CGSize(width: length, height: thickness)
        node.zRotation = atan2(p.vy, p.vx)
      } else {
        if node.texture !== textures.spark { node.texture = textures.spark }
        let s = max(2, p.baseSize * (0.55 + 0.55 * (1 - t)))
        node.size = CGSize(width: s, height: s)
        node.zRotation = 0
      }
    }
    hideTail(particlePool, from: simulation.particles.count)
  }

  private func ensurePool(
    _ pool: inout [SKSpriteNode], count: Int, texture: SKTexture, z: CGFloat
  ) {
    while pool.count < count {
      let node = SKSpriteNode(texture: texture)
      node.isHidden = true
      node.zPosition = z
      addChild(node)
      pool.append(node)
    }
  }

  private func hideTail(_ pool: [SKSpriteNode], from index: Int) {
    guard index < pool.count else { return }
    for i in index..<pool.count { pool[i].isHidden = true }
  }
}

private final class FireworkSKView: SKView {
  var interactive = false
  var onBeginCharge: ((CGPoint) -> Void)?
  var onUpdateCharge: ((CGPoint) -> Void)?
  var onReleaseCharge: ((CGPoint) -> Void)?
  var onEscape: (() -> Void)?
  var onToggleMute: (() -> Void)?

  override var acceptsFirstResponder: Bool { interactive }
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { interactive }

  private func scenePoint(_ event: NSEvent) -> CGPoint {
    let viewPt = convert(event.locationInWindow, from: nil)
    return scene?.convertPoint(fromView: viewPt) ?? viewPt
  }

  override func mouseDown(with event: NSEvent) {
    guard interactive else { return }
    window?.makeKey()
    onBeginCharge?(scenePoint(event))
  }

  override func mouseDragged(with event: NSEvent) {
    guard interactive else { return }
    onUpdateCharge?(scenePoint(event))
  }

  override func mouseUp(with event: NSEvent) {
    guard interactive else { return }
    onReleaseCharge?(scenePoint(event))
  }

  override func keyDown(with event: NSEvent) {
    guard interactive else { return }
    if event.keyCode == 53 {
      onEscape?()
      return
    }
    if event.charactersIgnoringModifiers?.lowercased() == "m" {
      onToggleMute?()
      return
    }
  }
}

private final class FireworkOverlayWindow: NSWindow {
  var allowsKey: Bool

  init(screen: NSScreen, interactive: Bool) {
    self.allowsKey = interactive
    super.init(
      contentRect: screen.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    setFrame(screen.frame, display: false)
    isOpaque = false
    backgroundColor = .clear
    hasShadow = false
    isReleasedWhenClosed = false
    ignoresMouseEvents = !interactive
    // Above normal windows and floating palettes, just below the macOS menu bar.
    level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - 1)
    collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient, .ignoresCycle]
  }

  override var canBecomeKey: Bool { allowsKey }
  override var canBecomeMain: Bool { allowsKey }
}

// MARK: - Subtle Free Mode Hint Pill

private final class HintPillView: NSVisualEffectView {
  private let label = NSTextField(labelWithString: "")

  init(text: String) {
    super.init(frame: .zero)
    material = .hudWindow
    blendingMode = .withinWindow
    state = .active
    wantsLayer = true
    layer?.cornerRadius = 15
    layer?.masksToBounds = true
    layer?.borderWidth = 0.75
    layer?.borderColor = NSColor.white.withAlphaComponent(0.18).cgColor

    label.stringValue = text
    label.font = .systemFont(ofSize: 12.5, weight: .medium)
    label.textColor = .white.withAlphaComponent(0.92)
    label.translatesAutoresizingMaskIntoConstraints = false
    addSubview(label)
    NSLayoutConstraint.activate([
      label.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 14),
      label.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -14),
      label.topAnchor.constraint(equalTo: topAnchor, constant: 7),
      label.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -7),
    ])
  }

  required init?(coder: NSCoder) { nil }

  func update(text: String) {
    label.stringValue = text
  }
}

// MARK: - Controller

@MainActor final class FireworksController {
  enum Mode { case idle, free, celebration, draining }

  private struct Surface {
    let window: FireworkOverlayWindow
    let view: FireworkSKView
    let scene: FireworkScene
    var hint: HintPillView?
  }

  private(set) var mode: Mode = .idle
  var isFreeMode: Bool { mode == .free }
  var activeWindowCount: Int { surfaces.count }

  private var surfaces: [Surface] = []
  private let audio = FireworkAudio()
  private var previousApp: NSRunningApplication?
  private var scheduledWork: [DispatchWorkItem] = []
  private var hintFadeWork: DispatchWorkItem?
  private var drainDeadlineWork: DispatchWorkItem?
  private var observers: [NSObjectProtocol] = []

  init(volume: Double) {
    audio.volume = Float(volume)
  }

  func setVolume(_ volume: Double) {
    audio.volume = Float(volume)
  }

  func enterFreeMode() {
    stopImmediately()
    let screens = NSScreen.screens
    guard !screens.isEmpty else { return }

    let front = NSWorkspace.shared.frontmostApplication
    previousApp = front?.bundleIdentifier == Bundle.main.bundleIdentifier ? nil : front

    mode = .free
    audio.muted = false
    let mouse = NSEvent.mouseLocation
    var primaryIndex = 0
    for (index, screen) in screens.enumerated() {
      if NSMouseInRect(mouse, screen.frame, false) { primaryIndex = index }
      surfaces.append(makeSurface(screen: screen, interactive: true))
    }

    attachHint(to: &surfaces[primaryIndex], text: hintText())
    scheduleHintFade(after: 3.4)

    NSApp.activate(ignoringOtherApps: true)
    for (index, surface) in surfaces.enumerated() {
      if index == primaryIndex {
        surface.window.makeKeyAndOrderFront(nil)
        surface.window.makeFirstResponder(surface.view)
      } else {
        surface.window.orderFrontRegardless()
      }
    }
    // Register resign-active on the next tick so closing the popover cannot cancel entry.
    DispatchQueue.main.async { [weak self] in
      guard let self, self.mode == .free else { return }
      self.installFreeModeObservers()
    }
  }

  func exitFreeMode(restoreFocus: Bool = true) {
    guard mode == .free else { return }
    removeObservers()
    hintFadeWork?.cancel()
    hintFadeWork = nil

    for surface in surfaces {
      surface.view.interactive = false
      surface.scene.cancelCharge()
      surface.scene.hasPendingWork = false
      surface.window.allowsKey = false
      surface.window.ignoresMouseEvents = true
      if let hint = surface.hint {
        NSAnimationContext.runAnimationGroup { ctx in
          ctx.duration = 0.16
          hint.animator().alphaValue = 0
        }
      }
    }

    let appToRestore = restoreFocus ? previousApp : nil
    previousApp = nil

    if surfaces.allSatisfy({ !$0.scene.simulation.isActive }) {
      stopImmediately()
      appToRestore?.activate()
      return
    }

    // Return desktop control immediately while letting final embers fade out.
    mode = .draining
    appToRestore?.activate()
    let cap = DispatchWorkItem { [weak self] in self?.stopImmediately() }
    drainDeadlineWork = cap
    DispatchQueue.main.asyncAfter(deadline: .now() + 4.0, execute: cap)
  }

  /// Launches a non-intrusive click-through celebratory salvo on the active screen.
  /// Returns true when firework sound effects are audible (so callers can skip duplicate chimes).
  @discardableResult
  func playCelebration() -> Bool {
    if mode == .free {
      if let target = surfaces.first {
        scheduleSalvo(on: target.scene)
        return audio.isAudible
      }
    }

    stopImmediately()
    let mouse = NSEvent.mouseLocation
    let screen =
      NSScreen.screens.first(where: { NSMouseInRect(mouse, $0.frame, false) })
      ?? NSScreen.main ?? NSScreen.screens.first
    guard let screen else { return false }

    mode = .celebration
    audio.muted = false
    let surface = makeSurface(screen: screen, interactive: false)
    surface.scene.hasPendingWork = true
    surfaces = [surface]
    scheduleSalvo(on: surface.scene)
    surface.window.orderFrontRegardless()
    return audio.isAudible
  }

  func stopImmediately() {
    removeObservers()
    previousApp = nil
    for item in scheduledWork { item.cancel() }
    scheduledWork.removeAll(keepingCapacity: false)
    hintFadeWork?.cancel()
    hintFadeWork = nil
    drainDeadlineWork?.cancel()
    drainDeadlineWork = nil

    for surface in surfaces {
      surface.scene.onIdle = nil
      surface.scene.onAudioCue = nil
      surface.scene.simulation.reset()
      surface.view.presentScene(nil)
      surface.window.orderOut(nil)
      surface.window.close()
    }
    surfaces.removeAll(keepingCapacity: false)
    audio.stop()
    mode = .idle
  }

  private func makeSurface(screen: NSScreen, interactive: Bool) -> Surface {
    let window = FireworkOverlayWindow(screen: screen, interactive: interactive)
    let view = FireworkSKView(frame: NSRect(origin: .zero, size: screen.frame.size))
    view.autoresizingMask = [.width, .height]
    view.allowsTransparency = true
    view.ignoresSiblingOrder = true
    view.preferredFramesPerSecond = 60
    view.interactive = interactive

    let scene = FireworkScene(size: screen.frame.size)
    scene.hasPendingWork = true
    scene.onAudioCue = { [weak self] cue in self?.audio.play(cue) }
    scene.onIdle = { [weak self] in self?.checkIdleTeardown() }

    view.onBeginCharge = { [weak scene] point in scene?.beginCharge(at: point) }
    view.onUpdateCharge = { [weak scene] point in scene?.updateCharge(to: point) }
    view.onReleaseCharge = { [weak scene] point in scene?.releaseCharge(at: point) }
    view.onEscape = { [weak self] in self?.exitFreeMode() }
    view.onToggleMute = { [weak self] in self?.toggleMute() }

    view.presentScene(scene)
    window.contentView = view
    return Surface(window: window, view: view, scene: scene, hint: nil)
  }

  private func attachHint(to surface: inout Surface, text: String) {
    let pill = HintPillView(text: text)
    pill.translatesAutoresizingMaskIntoConstraints = false
    pill.alphaValue = 0
    surface.view.addSubview(pill)
    NSLayoutConstraint.activate([
      pill.centerXAnchor.constraint(equalTo: surface.view.centerXAnchor),
      pill.topAnchor.constraint(equalTo: surface.view.topAnchor, constant: 48),
    ])
    NSAnimationContext.runAnimationGroup { ctx in
      ctx.duration = 0.22
      pill.animator().alphaValue = 1
    }
    surface.hint = pill
  }

  private func hintText() -> String {
    let soundState = audio.isAudible ? "M 静音" : "M 已静音"
    return "点击放烟花 · 长按蓄力 · \(soundState) · Esc 退出"
  }

  private func scheduleHintFade(after delay: TimeInterval) {
    hintFadeWork?.cancel()
    let work = DispatchWorkItem { [weak self] in
      guard let self, self.mode == .free else { return }
      for surface in self.surfaces {
        guard let hint = surface.hint else { continue }
        NSAnimationContext.runAnimationGroup { ctx in
          ctx.duration = 0.65
          hint.animator().alphaValue = 0.0
        }
      }
    }
    hintFadeWork = work
    DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: work)
  }

  private func toggleMute() {
    guard mode == .free else { return }
    audio.muted.toggle()
    let text = hintText()
    for surface in surfaces {
      guard let hint = surface.hint else { continue }
      hint.update(text: text)
      NSAnimationContext.runAnimationGroup { ctx in
        ctx.duration = 0.14
        hint.animator().alphaValue = 1
      }
    }
    scheduleHintFade(after: 1.8)
  }

  private func scheduleSalvo(on scene: FireworkScene) {
    scene.hasPendingWork = true
    let shots = FireworkSimulation.celebrationSalvo
    for (index, shot) in shots.enumerated() {
      let fire: () -> Void = { [weak self, weak scene] in
        guard let self, let scene, self.mode == .celebration || self.mode == .free else { return }
        let pt = CGPoint(x: scene.size.width * shot.nx, y: scene.size.height * shot.ny)
        scene.launch(
          at: pt, charge: shot.charge, style: shot.style, colors: (shot.primary, shot.secondary))
        if index == shots.count - 1 {
          scene.hasPendingWork = self.mode == .free
        }
      }
      if shot.delay <= 0 {
        fire()
      } else {
        let item = DispatchWorkItem(block: fire)
        scheduledWork.append(item)
        DispatchQueue.main.asyncAfter(deadline: .now() + shot.delay, execute: item)
      }
    }
  }

  private func checkIdleTeardown() {
    guard mode == .celebration || mode == .draining else { return }
    guard !surfaces.isEmpty,
      surfaces.allSatisfy({ !$0.scene.simulation.isActive && !$0.scene.hasPendingWork })
    else {
      return
    }
    stopImmediately()
  }

  private func installFreeModeObservers() {
    let center = NotificationCenter.default
    observers = [
      center.addObserver(
        forName: NSApplication.didResignActiveNotification, object: nil, queue: .main
      ) { [weak self] _ in
        MainActor.assumeIsolated { self?.exitFreeMode(restoreFocus: false) }
      },
      center.addObserver(
        forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
      ) { [weak self] _ in
        MainActor.assumeIsolated { self?.stopImmediately() }
      },
    ]
  }

  private func removeObservers() {
    let center = NotificationCenter.default
    for obs in observers { center.removeObserver(obs) }
    observers.removeAll(keepingCapacity: false)
  }
}

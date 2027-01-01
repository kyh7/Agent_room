import AVFoundation
import AppKit
import Foundation

// 1. Charge curve, stereo panning & preset coverage
precondition(FireworkSimulation.normalizedCharge(holdDuration: 0.05) == 0)
precondition(FireworkSimulation.normalizedCharge(holdDuration: 0.14) == 0)
let midCharge = FireworkSimulation.normalizedCharge(holdDuration: 0.7)
let fullCharge = FireworkSimulation.normalizedCharge(holdDuration: 2.5)
precondition(midCharge > 0.3 && midCharge < 0.9)
precondition(abs(fullCharge - 1.0) < 0.0001)
precondition(FireworkSimulation.panFor(x: 0, width: 1000) < -0.5)
precondition(abs(FireworkSimulation.panFor(x: 500, width: 1000)) < 0.001)
precondition(FireworkSimulation.panFor(x: 1000, width: 1000) > 0.5)
precondition(FireworkPreset.allCases.count == 6)

// 2. Hachi silhouette pattern geometry & symmetry sanity
let hachiDots = HachiPattern.dots
precondition(hachiDots.count >= 100, "Expected detailed Hachi contour")
precondition(hachiDots.contains(where: { $0.color == .hachiBlue }), "Expected Hachi blue cap")
precondition(hachiDots.contains(where: { $0.color == .warmWhite }), "Expected Hachi white face")
precondition(hachiDots.contains(where: { $0.color == .blush }), "Expected Hachi pink blush")
precondition(!hachiDots.contains(where: { $0.color == .gold }), "Hachi eyes/face should stay blue/white/pink, not yellow")
let minX = hachiDots.map(\.nx).min()!, maxX = hachiDots.map(\.nx).max()!
let minY = hachiDots.map(\.ny).min()!, maxY = hachiDots.map(\.ny).max()!
precondition(abs(minX + maxX) < 0.08, "Expected horizontally centered Hachi silhouette")
precondition(maxY > 0.7 && minY < -0.7, "Expected full vertical span from ears to chin")

// 3. All 5 shell styles: ascent, burst, secondary effects & full decay to idle
let bounds = CGSize(width: 1440, height: 900)
for style in FireworkShellStyle.allCases {
  let sim = FireworkSimulation()
  let launchCue = sim.launch(
    target: CGPoint(x: 720, y: 600), bounds: bounds, charge: 0.85, style: style)
  precondition(launchCue.kind == .launch)
  precondition(sim.isActive && sim.rockets.count == 1)

  var sawBurst = false
  var sawCrackle = false
  var peakParticles = 0
  for _ in 0..<520 {
    let cues = sim.step(dt: 1 / 60, bounds: bounds)
    if cues.contains(where: { $0.kind == .burst }) { sawBurst = true }
    if cues.contains(where: { $0.kind == .crackle }) { sawCrackle = true }
    peakParticles = max(peakParticles, sim.particles.count)
    precondition(sim.particles.count <= FireworkSimulation.maxParticles)
    if !sim.isActive { break }
  }
  precondition(sawBurst, "Expected burst for \(style)")
  precondition(sawCrackle, "Expected secondary crackle/sub-burst for \(style)")
  precondition(peakParticles >= 110, "Expected rich burst for \(style), got \(peakParticles)")
  precondition(!sim.isActive, "Expected full decay to idle for \(style)")
}

// 4. Charge scales burst size meaningfully (including Hachi outer halo)
func measurePeak(style: FireworkShellStyle, charge: CGFloat) -> Int {
  let sim = FireworkSimulation()
  sim.launch(target: CGPoint(x: 720, y: 600), bounds: bounds, charge: charge, style: style)
  var peak = 0
  for _ in 0..<110 {
    _ = sim.step(dt: 1 / 60, bounds: bounds)
    peak = max(peak, sim.particles.count)
  }
  return peak
}
precondition(measurePeak(style: .rainbow, charge: 1.0) > measurePeak(style: .rainbow, charge: 0.0) + 40)
precondition(measurePeak(style: .hachi, charge: 1.0) > measurePeak(style: .hachi, charge: 0.0) + 40)

// 5. Spacebar multi-point volley spread, charge scaling & full decay
precondition(FireworkSimulation.volleyCount(for: 0.0) == 5)
precondition(FireworkSimulation.volleyCount(for: 0.5) == 6)
precondition(FireworkSimulation.volleyCount(for: 0.9) == 7)
let volleyPts = FireworkSimulation.volleyTargets(count: 7, bounds: bounds)
precondition(volleyPts.count == 7)
let xs = volleyPts.map(\.x).sorted()
precondition(xs.first! > 60 && xs.last! < bounds.width - 60 && xs.last! - xs.first! > bounds.width * 0.55)
let volleySim = FireworkSimulation()
for pt in volleyPts {
  volleySim.launch(target: pt, bounds: bounds, charge: 0.85, preset: .hachi)
}
precondition(volleySim.rockets.count == 7)
for _ in 0..<540 {
  _ = volleySim.step(dt: 1 / 60, bounds: bounds)
  if !volleySim.isActive { break }
}
precondition(!volleySim.isActive, "Expected 7-rocket charged volley to decay cleanly to idle")

// 6. Celebration salvo choreography: grand Hachi finale for every preset
for preset in FireworkPreset.allCases {
  let salvo = FireworkSimulation.celebrationSalvo(for: preset)
  precondition(salvo.count >= 5)
  for i in 1..<salvo.count {
    precondition(salvo[i].delay >= salvo[i - 1].delay)
  }
  for shot in salvo {
    precondition(shot.nx > 0.1 && shot.nx < 0.9 && shot.ny > 0.4 && shot.ny < 0.9)
  }
  precondition(salvo.last?.style == .hachi && salvo.last?.charge == 1.0)
}
print("PASS physics, Hachi silhouette, 5 shell styles, crossette/crackle, grand Hachi finale")

// 6. Procedural audio buffers & lazy lifecycle
let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 2)!
for (name, buf) in [
  ("launch", FireworkAudio.makeLaunchBuffer(format: format)),
  ("burst", FireworkAudio.makeBurstBuffer(format: format)),
  ("crackle", FireworkAudio.makeCrackleBuffer(format: format)),
] {
  let n = Int(buf.frameLength)
  precondition(n > 10_000, "Buffer too short: \(name)")
  let left = buf.floatChannelData![0]
  var maxAbs: Float = 0
  var energy: Double = 0
  for i in 0..<n {
    let s = left[i]
    precondition(s.isFinite, "Non-finite sample in \(name)")
    maxAbs = max(maxAbs, abs(s))
    energy += Double(s * s)
  }
  precondition(maxAbs <= 1.0 && maxAbs > 0.05, "Unexpected peak in \(name): \(maxAbs)")
  precondition(sqrt(energy / Double(n)) > 0.005, "Silent buffer: \(name)")
}
let audio = FireworkAudio()
precondition(!audio.isRunning && audio.isAudible)
audio.volume = 0
precondition(!audio.isAudible && !audio.isRunning)
audio.volume = 0.7
audio.muted = true
precondition(!audio.isAudible && !audio.isRunning)
audio.stop()
print("PASS procedural audio buffers, mute/volume gating, lazy stop")

// 7. Overlay controller lifecycle, preset sync & teardown on MainActor
MainActor.assumeIsolated {
  let app = NSApplication.shared
  app.setActivationPolicy(.accessory)
  let controller = FireworksController(volume: 0, preset: .mixed)
  var notified: FireworkPreset?
  controller.onPresetChanged = { notified = $0 }
  precondition(controller.mode == .idle && controller.activeWindowCount == 0)

  let screens = NSScreen.screens.count
  controller.enterFreeMode()
  if screens > 0 {
    precondition(controller.isFreeMode && controller.activeWindowCount == screens)
    controller.setPreset(.hachi, notify: true)
    precondition(controller.preset == .hachi && notified == .hachi)
    controller.exitFreeMode(restoreFocus: false)
    precondition(controller.mode == .idle && controller.activeWindowCount == 0)

    let audible = controller.playCelebration()
    precondition(!audible)
    precondition(controller.mode == .celebration && controller.activeWindowCount == 1)
    controller.stopImmediately()
    precondition(controller.mode == .idle && controller.activeWindowCount == 0)
  }
}
print("PASS overlay lifecycle, preset sync, free mode exit, celebration teardown")

import AVFoundation
import AppKit
import Foundation

// 1. Charge curve & stereo panning
precondition(FireworkSimulation.normalizedCharge(holdDuration: 0.05) == 0)
precondition(FireworkSimulation.normalizedCharge(holdDuration: 0.14) == 0)
let midCharge = FireworkSimulation.normalizedCharge(holdDuration: 0.7)
let fullCharge = FireworkSimulation.normalizedCharge(holdDuration: 2.5)
precondition(midCharge > 0.3 && midCharge < 0.9)
precondition(abs(fullCharge - 1.0) < 0.0001)
precondition(FireworkSimulation.panFor(x: 0, width: 1000) < -0.5)
precondition(abs(FireworkSimulation.panFor(x: 500, width: 1000)) < 0.001)
precondition(FireworkSimulation.panFor(x: 1000, width: 1000) > 0.5)

// 2. Ascent, burst, shell styles, crackle & full decay to idle
let bounds = CGSize(width: 1440, height: 900)
for style in FireworkShellStyle.allCases {
  let sim = FireworkSimulation()
  let launchCue = sim.launch(target: CGPoint(x: 720, y: 620), bounds: bounds, charge: 0.85, style: style)
  precondition(launchCue.kind == .launch)
  precondition(sim.isActive && sim.rockets.count == 1)

  var sawBurst = false
  var sawCrackle = false
  var peakParticles = 0
  for _ in 0..<400 {
    let cues = sim.step(dt: 1 / 60, bounds: bounds)
    if cues.contains(where: { $0.kind == .burst }) { sawBurst = true }
    if cues.contains(where: { $0.kind == .crackle }) { sawCrackle = true }
    peakParticles = max(peakParticles, sim.particles.count)
    precondition(sim.particles.count <= FireworkSimulation.maxParticles)
    if !sim.isActive { break }
  }
  precondition(sawBurst, "Expected burst for \(style)")
  precondition(sawCrackle, "Expected high-charge crackle for \(style)")
  precondition(peakParticles >= 60, "Expected rich burst for \(style)")
  precondition(!sim.isActive, "Expected full decay to idle for \(style)")
}

// 3. Charge scales burst size meaningfully
func measurePeak(charge: CGFloat) -> Int {
  let sim = FireworkSimulation()
  sim.launch(target: CGPoint(x: 720, y: 600), bounds: bounds, charge: charge, style: .peony)
  var peak = 0
  for _ in 0..<90 {
    _ = sim.step(dt: 1 / 60, bounds: bounds)
    peak = max(peak, sim.particles.count)
  }
  return peak
}
precondition(measurePeak(charge: 1.0) > measurePeak(charge: 0.0) + 30)

// 4. Celebration salvo choreography sanity
let salvo = FireworkSimulation.celebrationSalvo
precondition(salvo.count >= 5)
for i in 1..<salvo.count {
  precondition(salvo[i].delay >= salvo[i - 1].delay)
}
for shot in salvo {
  precondition(shot.nx > 0.1 && shot.nx < 0.9 && shot.ny > 0.4 && shot.ny < 0.9)
}
precondition(salvo.last?.charge == 1.0)
print("PASS physics, charge scaling, crackle, decay, salvo choreography")

// 5. Procedural audio buffers & lazy lifecycle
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

// 6. Overlay controller lifecycle & teardown on MainActor
MainActor.assumeIsolated {
  let app = NSApplication.shared
  app.setActivationPolicy(.accessory)
  let controller = FireworksController(volume: 0)
  precondition(controller.mode == .idle && controller.activeWindowCount == 0)

  let screens = NSScreen.screens.count
  controller.enterFreeMode()
  if screens > 0 {
    precondition(controller.isFreeMode && controller.activeWindowCount == screens)
    controller.exitFreeMode(restoreFocus: false)
    precondition(controller.mode == .idle && controller.activeWindowCount == 0)

    let audible = controller.playCelebration()
    precondition(!audible)  // volume was 0
    precondition(controller.mode == .celebration && controller.activeWindowCount == 1)
    controller.stopImmediately()
    precondition(controller.mode == .idle && controller.activeWindowCount == 0)
  }
}
print("PASS overlay lifecycle, free mode exit, celebration teardown")

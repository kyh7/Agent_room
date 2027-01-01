import AppKit
import ServiceManagement
import SwiftUI

func png(_ image: NSImage, _ path: String) {
  let bitmap = NSBitmapImageRep(data: image.tiffRepresentation!)!
  try! bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
}

@MainActor final class Delegate: NSObject, NSApplicationDelegate, NSPopoverDelegate {
  private let model = Model()
  private lazy var localWeather = LocalWeather(channel: model.channel)
  private lazy var fireworks = FireworksController(
    volume: model.fireworkVolume,
    preset: FireworkPreset(rawValue: model.fireworkStyle) ?? .mixed)
  private var status: NSStatusItem!
  private let panel = NSPopover()
  private var timer: Timer?
  private var usage = ScreenUsage(
    file: URL(fileURLWithPath: Config.directory).appendingPathComponent("screen-time.json"))
  private var usageTimer: Timer?
  private lazy var keystrokes = KeystrokeMonitor(
    file: URL(fileURLWithPath: Config.directory).appendingPathComponent("keystrokes.json"))
  private var nearIdleLimit = false
  private var unattended = false
  private var animationClock = MenuAvatar.AnimationClock()
  private var screenLocked = false
  private var sleeping = false, displayAsleep = false, inactive = false
  private var suspended: Bool { sleeping || displayAsleep || inactive || screenLocked }
  private var reduceMotion = false
  private var lastIcon: MenuAvatar.Frame?
  private var images = [MenuAvatar.Frame: NSImage]()
  private var lastTitle = "", lastLabel = ""
  private var testStep = 0
  private let paired = Config.test && CommandLine.arguments.contains("--paired")
  func applicationDidFinishLaunching(_ note: Notification) {
    status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    if !Config.test { status.autosaveName = "BULEStatusItem" }
    if let b = status.button {
      b.target = self
      b.action = #selector(toggle)
      b.imagePosition = .imageLeading
      b.font = .monospacedDigitSystemFont(ofSize: 12, weight: .medium)
      b.setAccessibilityLabel("BULE 的小屋")
    }
    panel.behavior = .transient
    panel.delegate = self
    model.refresh = { [weak self] in self?.paint() }
    model.fireworkVolumeChanged = { [weak self] value in self?.fireworks.setVolume(value) }
    model.fireworkStyleChanged = { [weak self] raw in
      self?.fireworks.setPreset(FireworkPreset(rawValue: raw) ?? .mixed)
    }
    fireworks.onPresetChanged = { [weak self] preset in
      guard let self, self.model.fireworkStyle != preset.rawValue else { return }
      self.model.fireworkStyle = preset.rawValue
    }
    model.startFireworks = { [weak self] in
      guard let self else { return }
      self.panel.performClose(nil)
      self.fireworks.enterFreeMode()
    }
    keystrokes.onChange = { [weak self] today, total, authorized, saveFailed in
      guard let self else { return }
      if self.model.keystrokesToday != today { self.model.keystrokesToday = today }
      if self.model.keystrokesTotal != total { self.model.keystrokesTotal = total }
      if self.model.keystrokesAuthorized != authorized { self.model.keystrokesAuthorized = authorized }
      if self.model.keystrokesSaveFailed != saveFailed { self.model.keystrokesSaveFailed = saveFailed }
      if self.model.keystrokesExpanded { self.model.refreshKeystrokeSeries() }
    }
    model.keystrokeSeriesProvider = { [weak self] days in
      self?.keystrokes.series(last: days) ?? []
    }
    model.keystrokesPausedChanged = { [weak self] _ in
      self?.syncKeystrokes()
    }
    model.requestKeystrokeAccess = { [weak self] in
      KeystrokeMonitor.requestAuthorization()
      KeystrokeMonitor.openInputMonitoringSettings()
      self?.syncKeystrokes()
    }
    if !Config.test && Bundle.main.bundleIdentifier == "local.foiberh.bule"
      && !model.keystrokesPaused && !KeystrokeMonitor.isAuthorized
      && !UserDefaults.standard.bool(forKey: "keystrokePermissionRequested")
    {
      UserDefaults.standard.set(true, forKey: "keystrokePermissionRequested")
      KeystrokeMonitor.requestAuthorization()
    }
    NotificationCenter.default.addObserver(
      self, selector: #selector(powerChanged), name: .NSProcessInfoPowerStateDidChange, object: nil)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(powerChanged),
      name: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil)
    model.channel.received = { [weak self] data in self?.receive(data) }
    let center = NSWorkspace.shared.notificationCenter
    for name in [
      NSWorkspace.didWakeNotification, NSWorkspace.screensDidWakeNotification,
      NSWorkspace.sessionDidBecomeActiveNotification,
    ] {
      center.addObserver(self, selector: #selector(wake(_:)), name: name, object: nil)
    }
    for name in [
      NSWorkspace.willSleepNotification, NSWorkspace.screensDidSleepNotification,
      NSWorkspace.sessionDidResignActiveNotification,
    ] {
      center.addObserver(self, selector: #selector(sleepScreen(_:)), name: name, object: nil)
    }
    NotificationCenter.default.addObserver(
      self, selector: #selector(clockChanged), name: NSNotification.Name.NSSystemClockDidChange,
      object: nil
    )
    let distributed = DistributedNotificationCenter.default()
    for name in ["com.apple.screenIsLocked", "com.apple.screenIsUnlocked"] {
      distributed.addObserver(
        self, selector: #selector(lockChanged(_:)), name: Notification.Name(name),
        object: nil, suspensionBehavior: .deliverImmediately)
    }
    screenLocked =
      (CGSessionCopyCurrentDictionary() as? [String: Any])?["CGSSessionScreenIsLocked"] as? Bool
      ?? false
    powerChanged()
    model.channel.start()
    if Config.test {
      DispatchQueue.main.asyncAfter(deadline: .now() + (paired ? 65 : 18)) {
        print("verify timed out at", self.testStep)
        exit(1)
      }
    }
  }
  private func sampleUsage(flush: Bool = false) {
    let active = !suspended
    let idle =
      active
      ? CGEventSource.secondsSinceLastEventType(
        .combinedSessionState, eventType: CGEventType(rawValue: UInt32.max)!) : 0
    unattended = idle >= 60
    nearIdleLimit = idle >= ScreenUsage.idleLimit - 35
    do {
      try usage.sample(
        now: Date(), uptime: ProcessInfo.processInfo.systemUptime,
        idle: idle, active: active, flush: flush || model.usageSaveFailed)
      if model.usageSaveFailed { model.usageSaveFailed = false }
    } catch {
      model.usageSaveFailed = true
    }
    if model.panelVisible {
      model.screenSeconds = usage.seconds
      model.now = Date()
    }
  }
  private func scheduleUsage() {
    usageTimer?.invalidate()
    sampleUsage()
    guard !suspended else { return }
    // Preserve the ten-second resolution around the idle cutoff and the first input after it.
    let interval: TimeInterval = model.panelVisible ? 1 : nearIdleLimit ? 10 : 30
    let next = Timer(timeInterval: interval, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.scheduleUsage() }
    }
    next.tolerance = interval / 10
    RunLoop.main.add(next, forMode: .common)
    usageTimer = next
  }
  private func syncKeystrokes() {
    keystrokes.syncState(
      paused: model.keystrokesPaused, suspended: suspended, uiVisible: model.panelVisible)
  }
  func popoverDidShow(_ notification: Notification) {
    model.panelVisible = true
    scheduleUsage()
    syncKeystrokes()
    paint()
  }
  func popoverDidClose(_ notification: Notification) {
    model.panelVisible = false
    model.keystrokesExpanded = false
    panel.contentViewController = nil
    if model.page == "journal" { model.page = "main" }
    scheduleUsage()
    syncKeystrokes()
    paint()
  }
  func applicationWillTerminate(_ notification: Notification) {
    fireworks.stopImmediately()
    sampleUsage(flush: true)
    keystrokes.flush(force: true)
  }
  @objc private func powerChanged() {
    if suspended {
      if panel.isShown { panel.performClose(nil) }
      fireworks.stopImmediately()
    }
    reduceMotion = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
    model.powerSaving = suspended || ProcessInfo.processInfo.isLowPowerModeEnabled
    scheduleUsage()
    syncKeystrokes()
    paint()
  }
  @objc private func lockChanged(_ notification: Notification) {
    let locked = notification.name.rawValue == "com.apple.screenIsLocked"
    if locked {
      sampleUsage(flush: true)
      keystrokes.flush(force: true)
    }
    screenLocked = locked
    resumeIfVisible()
  }
  @objc func sleepScreen(_ notification: Notification) {
    sampleUsage(flush: true)
    keystrokes.flush(force: true)
    switch notification.name {
    case NSWorkspace.willSleepNotification:
      model.channel.send(["op": "flush"])
      sleeping = true
      localWeather.systemSleep()
    case NSWorkspace.screensDidSleepNotification: displayAsleep = true
    default: inactive = true
    }
    powerChanged()
  }
  @objc func wake(_ notification: Notification) {
    switch notification.name {
    case NSWorkspace.didWakeNotification:
      sleeping = false
      localWeather.systemWake()
    case NSWorkspace.screensDidWakeNotification: displayAsleep = false
    default: inactive = false
    }
    resumeIfVisible()
  }
  private func resumeIfVisible() {
    powerChanged()
    if !suspended { model.channel.send(["op": "refresh"]) }
  }
  @objc private func clockChanged() {
    sampleUsage()
    keystrokes.refreshDay()
    model.channel.send(["op": "refresh"])
    paint()
  }
  @objc func toggle() {
    if fireworks.isFreeMode {
      fireworks.exitFreeMode()
      return
    }
    if panel.isShown {
      panel.performClose(nil)
      return
    }
    model.page = "main"
    model.keystrokesExpanded = false
    sampleUsage()
    keystrokes.refreshDay()
    model.screenSeconds = usage.seconds
    model.now = Date()
    let host = NSHostingController(rootView: Panel(model: model))
    host.sizingOptions = [.preferredContentSize, .intrinsicContentSize]
    panel.contentViewController = host
    model.login = SMAppService.mainApp.status == .enabled
    model.channel.send(["op": "visit"])
    if let button = status.button {
      panel.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
      panel.contentViewController?.view.window?.makeKey()
    }
  }
  func receive(_ data: Data?) {
    guard let data else {
      localWeather.disconnected()
      model.connected = false
      model.error = "暂时连不上小屋，正在重试。请检查项目路径和存档。"
      return
    }
    if let state = try? JSONDecoder().decode(Room.self, from: data) {
      let old = model.room
      model.room = state
      if !Config.test && (!suspended || state.settings.weather != "local") {
        localWeather.sync(state.settings.weather == "local")
      }
      if !model.connected { model.connected = true }
      if !model.error.isEmpty { model.error = "" }
      if state.event.action == "celebrate" && old?.timer?.kind == "focus" && !Config.test {
        let playedFireworkAudio =
          !suspended && model.celebrateFireworks && fireworks.playCelebration()
        if model.sound && !playedFireworkAudio {
          NSSound(named: "Glass")?.play()
        }
      }
      paint()
      if paired { verifyPair(state) } else if Config.test { verify(state) }
    } else if let reply = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
      if let urlString = reply["url"] as? String, let url = URL(string: urlString) {
        if Config.test {
          precondition(url.port == Config.port)
          if paired {
            if testStep == 10 {
              print("READY", urlString)
              fflush(stdout)
            }
            if testStep == 12 {
              precondition((reply["browsers"] as? [String]) == ["com.google.Chrome"])
              testStep = 13
              model.timer("start")
            }
            return
          }
          testStep += 1
          if testStep == 9 {
            print("PASS native panel, images, browser scripts, timer, home reuse")
            fflush(stdout)
            NSApp.terminate(nil)
          } else {
            home()
          }
          return
        }
        panel.performClose(nil)
        Browser.show(url, connected: reply["browsers"] as? [String] ?? []) { self.model.error = $0 }
      } else {
        model.error = reply["error"] as? String ?? "无法打开小屋。"
      }
    }
  }
  private func paint() {
    timer?.invalidate()
    guard !suspended, let b = status.button else { return }
    let now = Date()
    let moving = model.animate && !model.powerSaving && !reduceMotion
    let state = model.room
    let iconTime = animationClock.time(for: model.avatar, now: now.timeIntervalSince1970,
      rest: model.panelVisible ? 0 : unattended ? 7 : 2.8)
    let (pose, change) = model.avatar.status(
      state, at: iconTime, moving: moving, compact: !model.panelVisible)
    if lastIcon != pose {
      if images[pose] == nil {
        if images.count >= 128 { images.removeAll(keepingCapacity: true) }
        images[pose] = pose.template()
      }
      b.image = images[pose]
      lastIcon = pose
    }
    let label = state?.label ?? "小屋"
    if lastLabel != label {
      b.toolTip = "BULE · " + label
      lastLabel = label
    }
    var title = ""
    var delay = change
    if let session = state?.timer {
      title = (session.paused > 0 ? " Ⅱ " : " ") + session.text(now)
      let left = session.remaining(now)
      if session.paused == 0 && left > 0 {
        let tick = left - ceil(left) + 1
        // Merge near-coincident callbacks, never present a countdown second early.
        delay = abs(delay - tick) < 0.012 ? max(delay, tick) : min(delay, tick)
      }
    }
    if title != lastTitle {
      b.title = title
      lastTitle = title
    }
    guard delay.isFinite else { return }
    let next = Timer(timeInterval: max(0.005, delay), repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.paint() }
    }
    next.tolerance = min(0.04, delay * 0.1)
    RunLoop.main.add(next, forMode: .common)
    timer = next
  }
  private func home() {
    model.channel.send([
      "op": "home", "root": Config.resources.appendingPathComponent("web").path,
      "port": Config.port,
    ])
  }
  private func verifyPair(_ room: Room) {
    switch testStep {
    case 0:
      testStep = 10
      home()
    case 10 where room.days == 1:
      testStep = 11
      model.act("sleep")
    case 11 where room.event.action == "wake":
      testStep = 12
      home()
    case 13 where (room.timer?.paused ?? 0) > 0:
      precondition(lastTitle.contains("Ⅱ"))
      testStep = 14
      model.timer("resume")
    case 14 where room.timer == nil:
      testStep = 15
    case 15 where room.event.action == "idle":
      testStep = 16
    case 16 where room.event.auto == true && room.event.action != "idle":
      print("PASS packaged app + browser, offline activity", room.event.action)
      fflush(stdout)
      NSApp.terminate(nil)
    default: break
    }
  }
  private func capturePanel(_ name: String) {
    guard panel.isShown, let view = panel.contentViewController?.view,
      let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)
    else { exit(3) }
    view.cacheDisplay(in: view.bounds, to: rep)
    try! rep.representation(using: .png, properties: [:])!.write(
      to: URL(fileURLWithPath: Config.root + "/test-results/native-\(name).png"))
  }
  private func verifyAvatars(_ room: Room) {
    for avatar in MenuAvatar.allCases where avatar != .bule {
      let (still, delay) = avatar.status(room, at: 1, moving: false)
      precondition(delay.isInfinite && still == avatar.status(nil, at: 3, moving: false).0)
      var frames = Set<MenuAvatar.Frame>()
      var time = 0.0
      while time < 5 {
        let (frame, next) = avatar.status(room, at: time, moving: true)
        precondition(frame == avatar.status(nil, at: time, moving: true, compact: true).0)
        precondition(next > 0 && next.isFinite)
        if frames.insert(frame).inserted {
          let icon = frame.template()
          precondition(icon.isTemplate && icon.representations.count == 2)
          precondition(icon.size == NSSize(width: avatar == .runner ? 34 : 24, height: 20))
        }
        time += next + 0.001
      }
      precondition(frames.count > 1 && frames.contains(still))
      // Check the actual status item clock, including the extra hold between loops.
      var clock = MenuAvatar.AnimationClock()
      var t = 0.0
      var sequence = [MenuAvatar.Frame]()
      var durations = [Double]()
      for _ in 0..<(frames.count * 2) {
        let phase = clock.time(for: avatar, now: t, rest: 7)
        let (frame, delay) = avatar.status(room, at: phase, moving: true)
        precondition(delay > 0 && delay.isFinite)
        sequence.append(frame)
        durations.append(delay)
        t += delay + 0.001
      }
      precondition(Set(sequence) == frames)
      for index in 0..<frames.count {
        precondition(sequence[index] == sequence[index + frames.count])
        if index > 0 {
          precondition(abs(durations[index] - durations[index + frames.count]) < 0.002)
        }
      }
    }
  }
  private func verify(_ room: Room) {
    switch testStep {
    case 0:
      testStep = 1
      verifyAvatars(room)
      model.avatar = .bule
      for safari in [true, false] {
        var error: NSDictionary?
        let script = NSAppleScript(source: Browser.source(safari, port: Config.port))
        guard script?.compileAndReturnError(&error) == true else {
          print(error as Any)
          exit(2)
        }
      }
      let (still, delay) = Portrait.status(nil, at: 5, moving: true)
      precondition(delay > 7 && still == Portrait.status(nil, at: 10, moving: true).0)
      precondition(Portrait.status(room, at: 1, moving: false).1.isInfinite)
      let template = Portrait.template(still)
      precondition(template.isTemplate && template.representations.count == 2)
      let examples = [
        "idle", "sleep", "read", "drink", "celebrate", "rain", "snow", "lantern", "present",
        "focus", "moon", "happy",
      ]
      let sheet = NSImage(size: NSSize(width: 576, height: 48), flipped: true) { _ in
        NSGraphicsContext.current?.cgContext.scaleBy(x: 2, y: 2)
        NSColor.white.setFill()
        NSRect(x: 0, y: 0, width: 288, height: 24).fill()
        for (i, name) in examples.enumerated() {
          let icon = Portrait.template(Portrait.pose(nil, 0.38, override: name))
          precondition(icon.isTemplate)
          icon.draw(
            in: NSRect(x: i * 24, y: 1, width: 24, height: 20), from: .zero, operation: .sourceOver,
            fraction: 1, respectFlipped: true, hints: nil)
        }
        return true
      }
      png(sheet, Config.root + "/test-results/native-icons.png")
      toggle()
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
        self.capturePanel("panel")
        self.model.page = "prefs"
        self.model.avatar = .hachi
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
          self.capturePanel("preferences")
          self.model.page = "play"
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
            precondition((self.panel.contentViewController?.view.bounds.height ?? 0) > 310)
            self.model.act("sleep")
          }
        }
      }
    case 1 where room.event.action == "sleep":
      testStep = 2
      model.act("wake")
    case 2 where room.event.action == "wake":
      testStep = 3
      model.timer("start")
    case 3 where room.timer != nil:
      testStep = 4
      model.avatar = .runner
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
        precondition(self.status.button?.image?.size.width == 34)
        precondition(self.lastTitle.contains(":"))
        self.model.timer("pause")
      }
    case 4 where (room.timer?.paused ?? 0) > 0:
      testStep = 5
      model.avatar = .usagi
      precondition(status.button?.image?.size.width == 24 && lastTitle.contains("Ⅱ"))
      model.timer("resume")
    case 5 where room.timer?.paused == 0:
      testStep = 6
      model.avatar = .kitten
      precondition(lastTitle.contains(":") && !lastTitle.contains("Ⅱ"))
      model.timer("stop")
    case 6 where room.timer == nil:
      testStep = 7
      model.avatar = .bule
      precondition(lastTitle.isEmpty)
      home()
    default: break
    }
  }
}
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = MainActor.assumeIsolated { Delegate() }
app.delegate = delegate
app.run()

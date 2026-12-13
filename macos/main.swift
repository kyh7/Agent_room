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
  private var status: NSStatusItem!
  private let panel = NSPopover()
  private var timer: Timer?
  private var usage = ScreenUsage(
    file: URL(fileURLWithPath: Config.directory).appendingPathComponent("screen-time.json"))
  private var usageTimer: Timer?
  private var screenLocked = false
  private var suspended = false
  private var lastIcon = "", lastTitle = ""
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
    let host = NSHostingController(rootView: Panel(model: model))
    host.sizingOptions = [.preferredContentSize, .intrinsicContentSize]
    panel.contentViewController = host
    model.refresh = { [weak self] in self?.paint(reset: true) }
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
    scheduleUsage()
    paint()
    model.channel.start()
    if Config.test {
      DispatchQueue.main.asyncAfter(deadline: .now() + (paired ? 65 : 18)) {
        print("verify timed out at", self.testStep)
        exit(1)
      }
    }
  }
  private func sampleUsage(flush: Bool = false) {
    let active = !suspended && !screenLocked
    let idle =
      active
      ? CGEventSource.secondsSinceLastEventType(
        .combinedSessionState, eventType: CGEventType(rawValue: UInt32.max)!) : 0
    do {
      try usage.sample(
        now: Date(), uptime: ProcessInfo.processInfo.systemUptime,
        idle: idle, active: active, flush: flush || model.usageSaveFailed)
      if model.usageSaveFailed { model.usageSaveFailed = false }
    } catch {
      model.usageSaveFailed = true
    }
    if model.screenSeconds != usage.seconds { model.screenSeconds = usage.seconds }
  }
  private func scheduleUsage() {
    usageTimer?.invalidate()
    sampleUsage()
    guard !suspended, !screenLocked else { return }
    let interval: TimeInterval = panel.isShown ? 1 : 10
    let next = Timer(timeInterval: interval, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated { self?.sampleUsage() }
    }
    next.tolerance = interval / 10
    RunLoop.main.add(next, forMode: .common)
    usageTimer = next
  }
  func popoverDidShow(_ notification: Notification) {
    model.panelVisible = true
    scheduleUsage()
  }
  func popoverDidClose(_ notification: Notification) {
    model.panelVisible = false
    scheduleUsage()
  }
  func applicationWillTerminate(_ notification: Notification) { sampleUsage(flush: true) }
  @objc private func lockChanged(_ notification: Notification) {
    let locked = notification.name.rawValue == "com.apple.screenIsLocked"
    if locked { sampleUsage(flush: true) }
    screenLocked = locked
    scheduleUsage()
  }
  @objc func sleepScreen(_ notification: Notification) {
    if notification.name == NSWorkspace.willSleepNotification { localWeather.systemSleep() }
    sampleUsage(flush: true)
    suspended = true
    scheduleUsage()
    timer?.invalidate()
  }
  @objc func wake(_ notification: Notification) {
    if notification.name == NSWorkspace.didWakeNotification { localWeather.systemWake() }
    suspended = false
    scheduleUsage()
    clockChanged()
  }
  @objc private func clockChanged() {
    sampleUsage()
    model.channel.send(["op": "refresh"])
    paint(reset: true)
  }
  @objc func toggle() {
    if panel.isShown {
      panel.performClose(nil)
      return
    }
    model.page = "main"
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
      if !Config.test { localWeather.sync(state.settings.weather == "local") }
      model.connected = true
      model.error = ""
      if state.event.action == "celebrate" && old?.timer != nil && model.sound && !Config.test {
        NSSound(named: "Glass")?.play()
      }
      paint(reset: true)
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
  private func paint(reset: Bool = false) {
    timer?.invalidate()
    guard !suspended, let b = status.button else { return }
    let now = Date()
    let moving =
      model.animate && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
      && !ProcessInfo.processInfo.isLowPowerModeEnabled
    let t = moving ? now.timeIntervalSince1970 : 0
    let state = model.room
    let action = state?.event.action ?? ""
    let short = action == "celebrate" || t.truncatingRemainder(dividingBy: 12) < 2
    let turning = Portrait.isReading(action) && Portrait.turnWindow(state, t)
    let drift = ["sleep", "rest", "drink", "happy"].contains(action) || state?.weather == "snow"
    let period = turning ? 0.05 : short ? 0.083 : drift ? 0.3 : 1.0
    let key = String(Int(t / period))
    if reset || lastIcon != key {
      b.image = Portrait.draw(state, t)
      lastIcon = key
      b.toolTip = "BULE · " + (state?.label ?? "小屋")
    }
    var title = ""
    if let session = state?.timer {
      title = (session.paused > 0 ? " Ⅱ " : " ") + session.text(now)
    }
    if title != lastTitle {
      b.title = title
      lastTitle = title
    }
    guard moving || state?.timer?.paused == 0 else { return }
    let interval = moving ? period : 1
    let delay = min(
      interval, 1 - now.timeIntervalSince1970.truncatingRemainder(dividingBy: 1) + 0.01)
    let next = Timer(timeInterval: delay, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.paint() }
    }
    next.tolerance = min(0.06, delay * 0.15)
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
  private func verify(_ room: Room) {
    switch testStep {
    case 0:
      testStep = 1
      for safari in [true, false] {
        var error: NSDictionary?
        let script = NSAppleScript(source: Browser.source(safari, port: Config.port))
        guard script?.compileAndReturnError(&error) == true else {
          print(error as Any)
          exit(2)
        }
      }
      let examples = [
        "idle", "sleep", "read", "drink", "celebrate", "rain", "snow", "lantern", "present",
        "focus", "moon", "happy",
      ]
      let sheet = NSImage(size: NSSize(width: 576, height: 48), flipped: true) { _ in
        NSGraphicsContext.current?.cgContext.scaleBy(x: 2, y: 2)
        NSColor.white.setFill()
        NSRect(x: 0, y: 0, width: 288, height: 24).fill()
        for (i, name) in examples.enumerated() {
          let icon = Portrait.draw(nil, 0.38, override: name)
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
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
        precondition(self.lastTitle.contains(":"))
        self.model.timer("pause")
      }
    case 4 where (room.timer?.paused ?? 0) > 0:
      testStep = 5
      model.timer("resume")
    case 5 where room.timer?.paused == 0:
      testStep = 6
      model.timer("stop")
    case 6 where room.timer == nil:
      testStep = 7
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

import AppKit
import CoreGraphics
import Foundation

struct KeystrokeDay: Equatable, Identifiable {
  let key: String
  let dateLabel: String
  let shortLabel: String
  let count: Int
  let isToday: Bool
  var id: String { key }
}

/// Pure modifier key-down edge detector. Tracks only modifier bitmasks in memory, never keycodes or text.
struct ModifierEdgeDetector {
  // Lower 16-bit device-dependent masks (L/R Ctrl, L/R Shift, L/R Cmd, L/R Alt) distinguish left vs right keys.
  private static let deviceMask: UInt64 = 0x0000_207F
  private static let genericMask: UInt64 =
    CGEventFlags.maskShift.rawValue | CGEventFlags.maskControl.rawValue
    | CGEventFlags.maskAlternate.rawValue | CGEventFlags.maskCommand.rawValue
    | CGEventFlags.maskSecondaryFn.rawValue
  private static let capsMask: UInt64 = CGEventFlags.maskAlphaShift.rawValue

  private var previous: UInt64

  init(initialFlags: UInt64 = 0) {
    previous = initialFlags
  }

  mutating func reset(flags: UInt64) {
    previous = flags
  }

  mutating func isKeyDown(_ flags: UInt64) -> Bool {
    defer { previous = flags }
    let newDev = flags & Self.deviceMask
    let oldDev = previous & Self.deviceMask
    if (newDev & ~oldDev) != 0 { return true }
    let newGen = flags & Self.genericMask
    let oldGen = previous & Self.genericMask
    if (newGen & ~oldGen) != 0 { return true }
    return (flags & Self.capsMask) != (previous & Self.capsMask)
  }
}

/// Daily keystroke counter persisted as local-date counts (HK GMT+8, matching ScreenUsage).
struct KeystrokeStore {
  static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 8 * 3600)!
    return calendar
  }()

  private static let weekdays = ["日", "一", "二", "三", "四", "五", "六"]

  private struct Snapshot: Codable {
    var days: [String: Int]
  }

  private let file: URL
  private var days: [String: Int]
  private var todayKey: String = ""
  private var todayStart: TimeInterval = 0
  private var nextDayStart: TimeInterval = 0
  private(set) var today: Int = 0
  private(set) var total: Int = 0
  private(set) var dirty: Bool = false

  init(file: URL, now: Date = Date()) {
    self.file = file
    var loaded = [String: Int]()
    if let data = try? Data(contentsOf: file),
      let saved = try? JSONDecoder().decode(Snapshot.self, from: data)
    {
      for (key, count) in saved.days where count > 0 && Self.isValidKey(key) {
        loaded[key] = count
      }
    }
    days = loaded
    total = loaded.values.reduce(0, +)
    rollDay(for: now)
  }

  static func dayKey(for date: Date) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  private static func isValidKey(_ key: String) -> Bool {
    guard key.count == 10 else { return false }
    let parts = key.split(separator: "-")
    return parts.count == 3 && parts[0].count == 4 && parts[1].count == 2 && parts[2].count == 2
      && parts.allSatisfy { Int($0) != nil }
  }

  mutating func syncDay(now: Date = Date()) {
    let ts = now.timeIntervalSince1970
    if ts >= nextDayStart || ts < todayStart {
      rollDay(for: now)
    }
  }

  private mutating func rollDay(for now: Date) {
    if !todayKey.isEmpty {
      if today > 0 { days[todayKey] = today } else { days.removeValue(forKey: todayKey) }
    }
    let start = Self.calendar.startOfDay(for: now)
    let next = Self.calendar.date(byAdding: .day, value: 1, to: start) ?? start.addingTimeInterval(86400)
    todayStart = start.timeIntervalSince1970
    nextDayStart = next.timeIntervalSince1970
    todayKey = Self.dayKey(for: start)
    today = days[todayKey] ?? 0
  }

  mutating func record(count: Int = 1, now: Date = Date()) {
    guard count > 0 else { return }
    syncDay(now: now)
    today += count
    total += count
    dirty = true
  }

  mutating func flush(force: Bool = false) throws {
    guard dirty || force else { return }
    if today > 0 { days[todayKey] = today } else { days.removeValue(forKey: todayKey) }
    try FileManager.default.createDirectory(
      at: file.deletingLastPathComponent(), withIntermediateDirectories: true,
      attributes: [.posixPermissions: 0o700])
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    try encoder.encode(Snapshot(days: days)).write(to: file, options: .atomic)
    dirty = false
  }

  mutating func series(last count: Int, now: Date = Date()) -> [KeystrokeDay] {
    guard count > 0 else { return [] }
    syncDay(now: now)
    if today > 0 { days[todayKey] = today }
    let startOfToday = Date(timeIntervalSince1970: todayStart)
    var result = [KeystrokeDay]()
    result.reserveCapacity(count)
    for offset in stride(from: -(count - 1), through: 0, by: 1) {
      let dayDate =
        Self.calendar.date(byAdding: .day, value: offset, to: startOfToday)
        ?? startOfToday.addingTimeInterval(Double(offset) * 86400)
      let key = Self.dayKey(for: dayDate)
      let c = Self.calendar.dateComponents([.month, .day, .weekday], from: dayDate)
      let dateLabel = String(format: "%02d/%02d", c.month ?? 0, c.day ?? 0)
      let isToday = offset == 0
      let weekdayIndex = max(0, min(6, (c.weekday ?? 1) - 1))
      let shortLabel = isToday ? "今" : Self.weekdays[weekdayIndex]
      result.append(
        KeystrokeDay(
          key: key, dateLabel: dateLabel, shortLabel: shortLabel,
          count: isToday ? today : (days[key] ?? 0), isToday: isToday))
    }
    return result
  }
}

/// Passive global keyboard event monitor using CGEventTap (.listenOnly) with batch disk flush and throttled UI sync.
@MainActor final class KeystrokeMonitor {
  private var store: KeystrokeStore
  private var modifiers = ModifierEdgeDetector()
  private var tap: CFMachPort?
  private var source: CFRunLoopSource?
  private var flushTimer: Timer?
  private var uiTimer: Timer?
  private var saveFailed = false

  var paused: Bool = false
  var suspended: Bool = false
  var uiVisible: Bool = false
  var onChange: ((Int, Int, Bool, Bool) -> Void)?

  var today: Int { store.today }
  var total: Int { store.total }
  var isRunning: Bool { tap != nil }
  static var isAuthorized: Bool { CGPreflightListenEventAccess() }

  init(file: URL) {
    store = KeystrokeStore(file: file)
  }

  deinit {
    flushTimer?.invalidate()
    uiTimer?.invalidate()
    if let source {
      CFRunLoopRemoveSource(CFRunLoopGetMain(), source, .commonModes)
    }
    if let tap {
      CGEvent.tapEnable(tap: tap, enable: false)
      CFMachPortInvalidate(tap)
    }
  }

  @discardableResult
  static func requestAuthorization() -> Bool {
    CGRequestListenEventAccess()
  }

  static func openInputMonitoringSettings() {
    if let url = URL(
      string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent")
    {
      NSWorkspace.shared.open(url)
    }
  }

  func syncState(paused: Bool, suspended: Bool, uiVisible: Bool) {
    let wasPaused = self.paused
    self.paused = paused
    self.suspended = suspended
    self.uiVisible = uiVisible
    store.syncDay()
    if paused && !wasPaused { flush(force: true) }
    if paused || suspended {
      stopTap()
    } else if tap == nil {
      startTapIfAuthorized()
    }
    if !uiVisible {
      uiTimer?.invalidate()
      uiTimer = nil
    }
    notifyNow()
  }

  func series(last days: Int) -> [KeystrokeDay] {
    store.series(last: days)
  }

  func refreshDay() {
    store.syncDay()
    notifyNow()
  }

  func flush(force: Bool = false) {
    flushTimer?.invalidate()
    flushTimer = nil
    do {
      try store.flush(force: force && saveFailed)
      if saveFailed {
        saveFailed = false
        notifyNow()
      }
    } catch {
      saveFailed = true
      notifyNow()
    }
  }

  private func startTapIfAuthorized() {
    guard Self.isAuthorized else { return }
    let mask: CGEventMask =
      (1 << CGEventType.keyDown.rawValue) | (1 << CGEventType.flagsChanged.rawValue)
    let userInfo = Unmanaged.passUnretained(self).toOpaque()
    guard
      let port = CGEvent.tapCreate(
        tap: .cgSessionEventTap,
        place: .headInsertEventTap,
        options: .listenOnly,
        eventsOfInterest: mask,
        callback: { _, type, event, refcon -> Unmanaged<CGEvent>? in
          guard let refcon else { return Unmanaged.passUnretained(event) }
          let monitor = Unmanaged<KeystrokeMonitor>.fromOpaque(refcon).takeUnretainedValue()
          MainActor.assumeIsolated {
            monitor.handle(type: type, event: event)
          }
          return Unmanaged.passUnretained(event)
        },
        userInfo: userInfo)
    else { return }

    let runLoopSource = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, port, 0)
    CFRunLoopAddSource(CFRunLoopGetMain(), runLoopSource, .commonModes)
    modifiers.reset(flags: CGEventSource.flagsState(.combinedSessionState).rawValue)
    CGEvent.tapEnable(tap: port, enable: true)
    tap = port
    source = runLoopSource
  }

  private func stopTap() {
    if let source {
      CFRunLoopRemoveSource(CFRunLoopGetMain(), source, .commonModes)
      self.source = nil
    }
    if let tap {
      CGEvent.tapEnable(tap: tap, enable: false)
      CFMachPortInvalidate(tap)
      self.tap = nil
    }
  }

  static func shouldCount(
    type: CGEventType, autorepeat: Int64, flags: UInt64, modifiers: inout ModifierEdgeDetector
  ) -> Bool {
    switch type {
    case .keyDown:
      return autorepeat == 0
    case .flagsChanged:
      return modifiers.isKeyDown(flags)
    default:
      return false
    }
  }

  private func handle(type: CGEventType, event: CGEvent) {
    if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
      if let tap, !paused, !suspended {
        modifiers.reset(flags: CGEventSource.flagsState(.combinedSessionState).rawValue)
        CGEvent.tapEnable(tap: tap, enable: true)
      }
      return
    }
    guard !paused, !suspended else { return }
    let autorepeat = type == .keyDown ? event.getIntegerValueField(.keyboardEventAutorepeat) : 0
    if Self.shouldCount(
      type: type, autorepeat: autorepeat, flags: event.flags.rawValue, modifiers: &modifiers)
    {
      recordHit()
    }
  }

  private func recordHit() {
    store.record()
    scheduleFlush()
    if uiVisible { scheduleUI() }
  }

  private func scheduleFlush() {
    guard flushTimer == nil else { return }
    let next = Timer(timeInterval: 60, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.flush() }
    }
    next.tolerance = 6
    RunLoop.main.add(next, forMode: .common)
    flushTimer = next
  }

  private func scheduleUI() {
    guard uiTimer == nil else { return }
    let next = Timer(timeInterval: 0.25, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self else { return }
        self.uiTimer = nil
        self.notifyNow()
      }
    }
    next.tolerance = 0.05
    RunLoop.main.add(next, forMode: .common)
    uiTimer = next
  }

  private func notifyNow() {
    let authorized = (paused || suspended) ? Self.isAuthorized : (Self.isAuthorized && tap != nil)
    onChange?(store.today, store.total, authorized, saveFailed)
  }
}

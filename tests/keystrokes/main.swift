import CoreGraphics
import Foundation

// 1. Modifier edge detection: L/R shift, Cmd+C, Fn, Caps Lock, virtual modifiers, reset.
do {
  let lShift: UInt64 = 0x0000_0002 | CGEventFlags.maskShift.rawValue
  let bothShift: UInt64 = 0x0000_0006 | CGEventFlags.maskShift.rawValue
  let rShift: UInt64 = 0x0000_0004 | CGEventFlags.maskShift.rawValue
  let lCmd: UInt64 = 0x0000_0008 | CGEventFlags.maskCommand.rawValue
  let fn: UInt64 = CGEventFlags.maskSecondaryFn.rawValue
  let caps: UInt64 = CGEventFlags.maskAlphaShift.rawValue

  var detector = ModifierEdgeDetector(initialFlags: 0)
  // Left Shift down -> Right Shift down -> Left up -> Right up = 2 presses.
  precondition(detector.isKeyDown(lShift) == true)
  precondition(detector.isKeyDown(lShift) == false)  // duplicate flags ignored
  precondition(detector.isKeyDown(bothShift) == true)
  precondition(detector.isKeyDown(rShift) == false)
  precondition(detector.isKeyDown(0) == false)

  // Cmd down -> Cmd up = 1 press (regular key 'C' handled by keyDown => Cmd+C = 2).
  precondition(detector.isKeyDown(lCmd) == true)
  precondition(detector.isKeyDown(0) == false)

  // Fn down -> Fn up = 1 press.
  precondition(detector.isKeyDown(fn) == true)
  precondition(detector.isKeyDown(0) == false)

  // Caps Lock toggles on each press; duplicate flags while held do not recount.
  precondition(detector.isKeyDown(caps) == true)
  precondition(detector.isKeyDown(caps) == false)
  precondition(detector.isKeyDown(0) == true)

  // Virtual/generic modifier without lower device bits.
  precondition(detector.isKeyDown(CGEventFlags.maskAlternate.rawValue) == true)
  precondition(detector.isKeyDown(0) == false)

  // Reset preserves pre-existing Caps Lock state without false trigger.
  detector.reset(flags: caps)
  precondition(detector.isKeyDown(caps) == false)
  precondition(detector.isKeyDown(0) == true)
  print("PASS modifier edge detection (L/R shift, Cmd, Fn, Caps Lock, virtual, reset)")
}

// 2. Event-level counting accuracy: keyDown, autorepeat filter, Cmd+C combo, keyUp ignored.
do {
  let lCmd: UInt64 = 0x0000_0008 | CGEventFlags.maskCommand.rawValue
  var mods = ModifierEdgeDetector(initialFlags: 0)
  var hits = 0
  func feed(_ type: CGEventType, autorepeat: Int64 = 0, flags: UInt64 = 0) {
    if MainActor.assumeIsolated({
      KeystrokeMonitor.shouldCount(type: type, autorepeat: autorepeat, flags: flags, modifiers: &mods)
    }) {
      hits += 1
    }
  }
  // Regular key press + 3 long-press repeats + keyUp => 1 hit.
  feed(.keyDown, autorepeat: 0)
  feed(.keyDown, autorepeat: 1)
  feed(.keyDown, autorepeat: 1)
  feed(.keyDown, autorepeat: 1)
  feed(.keyUp, autorepeat: 0)
  precondition(hits == 1)

  // Cmd + C (Cmd down + C down + C repeat + C up + Cmd up) => +2 hits (total 3).
  feed(.flagsChanged, flags: lCmd)
  feed(.keyDown, autorepeat: 0, flags: lCmd)
  feed(.keyDown, autorepeat: 1, flags: lCmd)
  feed(.keyUp, flags: lCmd)
  feed(.flagsChanged, flags: 0)
  precondition(hits == 3)
  print("PASS event counting accuracy (autorepeat filter, Cmd+C = 2, keyUp ignored)")
}

// 3. Persistence, restart recovery, midnight rollover (HK GMT+8), and 7/30-day series.
do {
  let folder = FileManager.default.temporaryDirectory
    .appendingPathComponent("bule-keystrokes-" + UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: folder) }
  let file = folder.appendingPathComponent("keystrokes.json")

  let iso = ISO8601DateFormatter()
  // 2026-12-31 23:59:55 HKT = 2026-12-31T15:59:55Z
  let beforeMidnight = iso.date(from: "2026-12-31T15:59:55Z")!
  // 2027-01-01 00:00:03 HKT = 2026-12-31T16:00:03Z
  let afterMidnight = iso.date(from: "2026-12-31T16:00:03Z")!
  // 2027-01-02 10:00:00 HKT = 2027-01-02T02:00:00Z
  let twoDaysLater = iso.date(from: "2027-01-02T02:00:00Z")!

  var store = KeystrokeStore(file: file, now: beforeMidnight)
  precondition(store.today == 0 && store.total == 0 && !store.dirty)

  store.record(count: 1, now: beforeMidnight)
  store.record(count: 4, now: beforeMidnight.addingTimeInterval(2))
  precondition(store.today == 5 && store.total == 5 && store.dirty)

  // Flush writes atomic JSON containing only date->count map.
  try store.flush()
  precondition(!store.dirty)
  let raw = try String(contentsOf: file, encoding: .utf8)
  precondition(raw.contains("\"2026-12-31\":5") && raw.contains("\"days\""))

  // Same-day restart restores both today and total.
  var restarted = KeystrokeStore(file: file, now: beforeMidnight.addingTimeInterval(3))
  precondition(restarted.today == 5 && restarted.total == 5 && !restarted.dirty)

  // Cross-day rollover via record: today resets, total keeps growing.
  restarted.record(count: 2, now: afterMidnight)
  precondition(restarted.today == 2 && restarted.total == 7 && restarted.dirty)
  try restarted.flush()

  // Next-day restart with zero presses today: today == 0, total == 7.
  var dayTwo = KeystrokeStore(file: file, now: twoDaysLater)
  precondition(dayTwo.today == 0 && dayTwo.total == 7)

  // Record on Jan 2, then check 7-day and 30-day series.
  dayTwo.record(count: 10, now: twoDaysLater)
  let week = dayTwo.series(last: 7, now: twoDaysLater)
  precondition(week.count == 7)
  precondition(week.last?.key == "2027-01-02" && week.last?.count == 10 && week.last?.isToday == true)
  precondition(week[5].key == "2027-01-01" && week[5].count == 2 && week[5].isToday == false)
  precondition(week[4].key == "2026-12-31" && week[4].count == 5 && week[4].isToday == false)
  precondition(week[0].count == 0)

  let month = dayTwo.series(last: 30, now: twoDaysLater)
  precondition(month.count == 30)
  precondition(month.reduce(0) { $0 + $1.count } == 17)
  precondition(month.filter(\.isToday).count == 1 && month.last?.isToday == true)

  // Idle midnight rollover via syncDay without any keystrokes.
  let dayThree = iso.date(from: "2027-01-03T01:00:00Z")!
  dayTwo.syncDay(now: dayThree)
  precondition(dayTwo.today == 0 && dayTwo.total == 17)
  try dayTwo.flush()

  // Corrupt JSON and invalid entries recover safely without crash.
  let corruptFile = folder.appendingPathComponent("corrupt.json")
  try "{not-json".write(to: corruptFile, atomically: true, encoding: .utf8)
  let recovered = KeystrokeStore(file: corruptFile, now: twoDaysLater)
  precondition(recovered.today == 0 && recovered.total == 0)

  let filteredFile = folder.appendingPathComponent("filtered.json")
  try "{\"days\":{\"2027-01-02\":12,\"bad-date\":99,\"2027-01-01\":-5}}".write(
    to: filteredFile, atomically: true, encoding: .utf8)
  let filtered = KeystrokeStore(file: filteredFile, now: twoDaysLater)
  precondition(filtered.today == 12 && filtered.total == 12)

  print("PASS persistence, restart recovery, HK midnight rollover, 7/30-day series, corrupt recovery")
}

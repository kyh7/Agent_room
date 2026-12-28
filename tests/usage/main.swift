import Foundation

let folder = FileManager.default.temporaryDirectory.appendingPathComponent("bule-usage-" + UUID().uuidString)
defer { try? FileManager.default.removeItem(at: folder) }
let file = folder.appendingPathComponent("screen-time.json")
let noon = ISO8601DateFormatter().date(from: "2026-12-13T04:00:00Z")!
var usage = ScreenUsage(file: file, now: noon)
func sample(_ elapsed: Double, idle: Double = 0, active: Bool = true, flush: Bool = false) throws {
  try usage.sample(
    now: noon.addingTimeInterval(elapsed), uptime: elapsed,
    idle: idle, active: active, flush: flush)
}

// Short gaps for reading count. The tail beyond five minutes does not.
try sample(0)
for seconds in stride(from: 10, through: 320, by: 10) {
  try sample(Double(seconds), idle: Double(seconds))
}
precondition(usage.seconds == 300)
try sample(330, idle: 3)
precondition(usage.seconds == 303)
try sample(337, flush: true)
precondition(usage.seconds == 310)
try sample(337, active: false)
try sample(354, active: false)
try sample(370)
try sample(380, flush: true)
precondition(usage.seconds == 320)
print("PASS idle cutoff, activity resumption, lock and unlock")

usage = ScreenUsage(file: file, now: noon.addingTimeInterval(500))
try sample(500)
precondition(usage.seconds == 320)
try sample(510)
precondition(usage.seconds == 330)
try usage.sample(now: noon.addingTimeInterval(4110), uptime: 510, idle: 0, active: true)
precondition(usage.seconds == 330)
precondition(ScreenUsage.clock(3661) == "01:01:01")
print("PASS same-day restart, sleep without uptime, duration formatting")

let midnight = ISO8601DateFormatter().date(from: "2026-12-13T16:00:00Z")!
try usage.sample(now: midnight.addingTimeInterval(-5), uptime: 520, idle: 0, active: true)
try usage.sample(
  now: midnight.addingTimeInterval(3), uptime: 528, idle: 0, active: true, flush: true)
precondition(usage.seconds == 3)
precondition(ScreenUsage(file: file, now: midnight.addingTimeInterval(10)).seconds == 3)
precondition(ScreenUsage(file: file, now: midnight.addingTimeInterval(86400)).seconds == 0)
try usage.sample(now: midnight.addingTimeInterval(8), uptime: 533, idle: 5, active: false)
try usage.sample(now: midnight.addingTimeInterval(90000), uptime: 550, idle: 0, active: true)
precondition(usage.seconds == 0)
print("PASS midnight split, next-day restart, overnight lock")

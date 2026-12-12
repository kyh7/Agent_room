import Foundation

/// The previous sample lives only in memory. A relaunch never bills the time BULE was closed.
struct ScreenUsage {
  static let idleLimit: TimeInterval = 5 * 60
  private static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 8 * 3600)!
    return calendar
  }()

  private struct Total: Codable {
    let day: Date
    var seconds: TimeInterval
  }

  private struct Sample {
    let uptime: TimeInterval
    let idle: TimeInterval
  }

  private let file: URL
  private var total: Total
  private var previous: Sample?
  private var persisted: TimeInterval
  var seconds: Int { Int(total.seconds) }

  init(file: URL, now: Date = Date()) {
    self.file = file
    let day = Self.calendar.startOfDay(for: now)
    if let data = try? Data(contentsOf: file),
      let saved = try? JSONDecoder().decode(Total.self, from: data),
      saved.day == day, (0...86400).contains(saved.seconds)
    {
      total = saved
    } else {
      total = Total(day: day, seconds: 0)
    }
    persisted = total.seconds
  }

  mutating func sample(
    now: Date, uptime: TimeInterval, idle: TimeInterval, active: Bool, flush: Bool = false
  ) throws {
    let day = Self.calendar.startOfDay(for: now)
    if total.day != day {
      total = Total(day: day, seconds: 0)
      persisted = 0
    }
    let last = previous
    previous = nil
    if active && idle.isFinite && idle >= 0 {
      previous = Sample(uptime: uptime, idle: idle)
      if let last {
        // Uptime excludes system sleep. Clip to today's portion of the interval.
        let elapsed = uptime - last.uptime
        if elapsed > 0 && elapsed <= 60 {
          let start = max(0, elapsed - now.timeIntervalSince(day))
          let end = min(elapsed, Self.idleLimit - last.idle)
          // If input resumes after inactivity, count only from that input onward.
          total.seconds += max(0, end - start)
          if idle < elapsed {
            let resumed = max(start, end, elapsed - idle)
            total.seconds += elapsed - resumed
          }
        }
      }
    }
    if total.seconds != persisted && (flush || !active || total.seconds - persisted >= 60) {
      try FileManager.default.createDirectory(
        at: file.deletingLastPathComponent(), withIntermediateDirectories: true,
        attributes: [.posixPermissions: 0o700])
      try JSONEncoder().encode(total).write(to: file, options: .atomic)
      persisted = total.seconds
    }
  }

  static func clock(_ seconds: Int) -> String {
    String(format: "%02d:%02d:%02d", seconds / 3600, (seconds / 60) % 60, seconds % 60)
  }
}

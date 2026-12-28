import Darwin
import Foundation

struct Session: Decodable {
  let kind: String
  let end, paused, minutes: Int
  func remaining(_ now: Date) -> Double {
    paused > 0 ? Double(paused) / 1000 : max(0, Double(end) / 1000 - now.timeIntervalSince1970)
  }
  func text(_ now: Date) -> String {
    let s = Int(ceil(remaining(now)))
    return String(format: "%02d:%02d", s / 60, s % 60)
  }
}
struct Activity: Decodable {
  let auto: Bool?
  let id: Int
  let action: String
  let at: Double
}
struct Entry: Decodable {
  let at: Double
  let text: String
  let count: Int?
}
struct Greeting: Decodable { let message: String }
struct Settings: Decodable {
  let auto: Bool
  let weather: String
  let fixedMinute: Int
}
struct SkyWeights: Decodable, Equatable {
  let night, dawn, day, dusk: Double
}
struct Room: Decodable {
  let weights: SkyWeights?
  let phase, degrees, sunlight, status, city, zone, weatherLine: String?
  let event: Activity
  let timer: Session?
  let days, today: Int
  let day, clock, weather, label: String
  let settings: Settings
  let journal: [Entry]
  let festival, occasion: String?
  let greeting: Greeting?
}

struct Config {
  static let root = Bundle.main.object(forInfoDictionaryKey: "ProjectRoot") as! String
  static let resources = Bundle.main.resourceURL!
  static let test = CommandLine.arguments.contains("--verify")
  static let directory = root + (test ? "/test-results/.bule/native-" + String(getpid()) : "/.bule")
  static let port = test ? (CommandLine.arguments.contains("--paired") ? 52186 : 52187) : 5173
}

// One ordered newline-delimited stream on a private Unix socket. No HTTP control port for the app.
final class Channel {
  private let queue = DispatchQueue(label: "local.bule.channel")
  private var handle: FileHandle?
  private var child: Process?
  private var input = Data()
  private var attempts = 0
  private var journalVisible = false
  func showJournal(_ visible: Bool) {
    queue.async {
      guard self.journalVisible != visible else { return }
      self.journalVisible = visible
      self.send(["op": "journal", "visible": visible])
    }
  }
  var received: ((Data?) -> Void)?
  func start() { queue.async { self.connect() } }
  private func connect() {
    let fd = socket(AF_UNIX, SOCK_STREAM, 0)
    var a = sockaddr_un()
    a.sun_family = sa_family_t(AF_UNIX)
    a.sun_len = UInt8(MemoryLayout<sockaddr_un>.size)
    let path = Array((Config.directory + "/life.sock").utf8CString)
    guard path.count <= MemoryLayout.size(ofValue: a.sun_path), fd >= 0 else {
      if fd >= 0 { close(fd) }
      return report(nil)
    }
    _ = withUnsafeMutableBytes(of: &a.sun_path) { p in memcpy(p.baseAddress!, path, path.count) }
    let result = withUnsafePointer(to: &a) { p in
      p.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.connect(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size))
      }
    }
    guard result == 0 else {
      close(fd)
      if attempts % 12 == 0 && child?.isRunning != true {
        let task = Process()
        task.executableURL = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/node")
        task.arguments = [
          Config.resources.appendingPathComponent("service.mjs").path, Config.directory,
        ]
        task.environment = ["HOME": NSHomeDirectory(), "PATH": "/usr/bin:/bin"]
        task.currentDirectoryURL = Config.resources
        task.standardInput = FileHandle.nullDevice
        task.standardOutput = FileHandle.nullDevice
        task.standardError = FileHandle.nullDevice
        do {
          try task.run()
          child = task
        } catch { report(nil) }
      }
      attempts += 1
      if attempts == 10 { report(nil) }
      queue.asyncAfter(deadline: .now() + (attempts < 10 ? 0.16 : 2)) { self.connect() }
      return
    }
    attempts = 0
    var yes: Int32 = 1
    setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, socklen_t(MemoryLayout<Int32>.size))
    let file = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
    handle = file
    input.removeAll()
    file.readabilityHandler = { [weak self] source in
      let chunk = source.availableData
      if chunk.isEmpty { source.readabilityHandler = nil }
      self?.read(chunk, from: source)
    }
    send([
      "op": "subscribe", "compact": !journalVisible, "root": Config.resources.appendingPathComponent("web").path,
      "port": Config.port,
    ])
  }
  private func read(_ data: Data, from file: FileHandle) {
    queue.async {
      guard self.handle === file else { return }
      if data.isEmpty {
        self.handle = nil
        self.report(nil)
        self.queue.asyncAfter(deadline: .now() + 0.35) { self.connect() }
        return
      }
      self.input.append(data)
      while let end = self.input.firstIndex(of: 10) {
        self.report(Data(self.input[..<end]))
        self.input.removeSubrange(...end)
      }
    }
  }
  func send(_ command: [String: Any]) {
    guard var bytes = try? JSONSerialization.data(withJSONObject: command) else { return }
    bytes.append(10)
    let packet = bytes
    queue.async { try? self.handle?.write(contentsOf: packet) }
  }
  private func report(_ data: Data?) { DispatchQueue.main.async { self.received?(data) } }
}

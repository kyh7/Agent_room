import AppKit
import CoreLocation
import SwiftUI

// Use a public sample location only. This path never creates a CLLocationManager.
if CommandLine.arguments.contains("--live") {
  Task {
    do {
      let sample = CLLocation(latitude: 22.3, longitude: 114.2)
      let data = try await OpenMeteo.fetch(sample, zone: "Asia/Hong_Kong")
      FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: data))
      exit(0)
    } catch {
      print(error)
      exit(1)
    }
  }
  dispatchMain()
}

_ = NSApplication.shared
let model = Model()
model.connected = true
let host = NSHostingView(rootView: Panel(model: model))
let window = NSWindow(
  contentRect: NSRect(x: 0, y: 0, width: 308, height: 480),
  styleMask: [.borderless], backing: .buffered, defer: false)
window.contentView = host
window.appearance = NSAppearance(named: .darkAqua)
while let line = readLine() {
  let room = try JSONDecoder().decode(Room.self, from: Data(line.utf8))
  model.room = room
  model.page = room.settings.fixedMinute < 0 ? "prefs" : "main"
  host.setFrameSize(host.fittingSize)
  host.layoutSubtreeIfNeeded()
  RunLoop.current.run(until: Date().addingTimeInterval(0.12))
  let rep = host.bitmapImageRepForCachingDisplay(in: host.bounds)!
  host.cacheDisplay(in: host.bounds, to: rep)
  let name = model.page == "prefs" ? "prefs" : room.weather + "-" + room.phase!
  try rep.representation(using: .png, properties: [:])!.write(
    to: URL(fileURLWithPath: "test-results/local/native-" + name + ".png"))
}

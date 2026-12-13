import AppKit
import CoreLocation
import SwiftUI

// Advance a virtual clock without querying the Mac's location or sleeping it.
if CommandLine.arguments.contains("--schedule") {
  let start = ContinuousClock.now
  var schedule = WeatherSchedule()
  var locations = 0
  var forecasts = 0
  for minute in 0..<1440 {
    let now = start.advanced(by: .seconds(minute * 60))
    if schedule.next(hasPoint: locations > 0, at: now) == .locate {
      locations += 1
      schedule.locationRequested()
    }
    if schedule.next(hasPoint: true, at: now) == .forecast {
      forecasts += 1
      schedule.fetched(success: true, at: now)
    }
    precondition(schedule.next(hasPoint: true, at: now) == nil)
  }
  precondition(locations == 1 && forecasts == 48)
  print("PASS 24 hours: one location, 48 forecasts")

  let day = start.advanced(by: .seconds(86400))
  schedule.fetched(success: false, at: day)
  precondition(schedule.next(hasPoint: true, at: day.advanced(by: .seconds(299))) == nil)
  precondition(schedule.next(hasPoint: true, at: day.advanced(by: .seconds(300))) == .forecast)
  schedule.fetched(success: true, at: day)
  schedule.sleep(at: day)
  schedule.wake(at: day.advanced(by: .seconds(600)))
  precondition(schedule.next(hasPoint: true, at: day.advanced(by: .seconds(600))) == nil)
  schedule.refreshForecast()
  precondition(schedule.next(hasPoint: true, at: day.advanced(by: .seconds(601))) == .forecast)
  for seconds in [3599, 3600, 28800] {
    var nap = schedule
    let wake = day.advanced(by: .seconds(seconds))
    nap.sleep(at: day)
    nap.sleep(at: day.advanced(by: .seconds(10)))
    precondition(nap.next(hasPoint: true, at: wake) == nil)
    nap.wake(at: wake)
    precondition(nap.next(hasPoint: true, at: wake) == (seconds < 3600 ? .forecast : .locate))
    if seconds >= 3600 { nap.locationRequested() }
    nap.fetched(success: true, at: wake)
    nap.wake(at: wake)
    precondition(nap.next(hasPoint: true, at: wake) == nil)
  }
  var failed = WeatherSchedule()
  failed.locationRequested()
  precondition(failed.next(hasPoint: false, at: day) == nil)
  print("PASS network retry, reconnect, short/long sleep, duplicate events and failed fix")
  exit(0)
}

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

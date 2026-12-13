import AppKit
import CoreLocation

enum OpenMeteo {
  static func fetch(_ location: CLLocation, zone: String?) async throws -> [String: Any] {
    var url = URLComponents(string: "https://api.open-meteo.com/v1/forecast")!
    let point = location.coordinate
    url.queryItems = [
      URLQueryItem(name: "latitude", value: String(point.latitude)),
      URLQueryItem(name: "longitude", value: String(point.longitude)),
      URLQueryItem(name: "timezone", value: zone ?? "auto"),
      URLQueryItem(name: "current", value: "temperature_2m,weather_code"),
      URLQueryItem(name: "daily", value: "sunrise,sunset,daylight_duration"),
      URLQueryItem(name: "forecast_days", value: "3"),
      URLQueryItem(name: "timeformat", value: "unixtime"),
    ]
    let config = URLSessionConfiguration.ephemeral
    config.timeoutIntervalForResource = 35
    config.urlCache = nil
    config.httpCookieStorage = nil
    let session = URLSession(configuration: config)
    defer { session.finishTasksAndInvalidate() }
    let (bytes, response) = try await session.data(from: url.url!)
    guard (response as? HTTPURLResponse)?.statusCode == 200,
      var data = try JSONSerialization.jsonObject(with: bytes) as? [String: Any],
      data["daily"] != nil, data["current"] != nil
    else { throw URLError(.badServerResponse) }
    data.removeValue(forKey: "longitude")
    return data
  }
}

// All requests are opt-in. The service already wakes at minute boundaries, so use
// its snapshots and wake notifications instead of running a second polling loop.
@MainActor final class LocalWeather: NSObject, @preconcurrency CLLocationManagerDelegate {
  private let channel: Channel
  private var manager: CLLocationManager?
  private var task: Task<Void, Never>?
  private var point: CLLocation?
  private var city: String?
  private var zone: String?
  private var due = Date.distantPast
  private var locating = false
  private var denied = false
  private var requested = false
  private var deadline: Timer?

  init(channel: Channel) { self.channel = channel }

  func sync(_ enabled: Bool) {
    guard enabled else {
      if manager != nil {
        cancel()
        manager?.delegate = nil
        manager = nil
        point = nil
        city = nil
        zone = nil
        requested = false
        denied = false
      }
      return
    }
    if manager == nil {
      let source = CLLocationManager()
      source.desiredAccuracy = kCLLocationAccuracyThreeKilometers
      manager = source
      source.delegate = self
      channel.send(["op": "forecast", "issue": "loading"])
      due = .distantPast
    }
    guard let manager else { return }
    switch manager.authorizationStatus {
    case .notDetermined:
      if !requested {
        requested = true
        NSApp.activate(ignoringOtherApps: true)
        manager.requestWhenInUseAuthorization()
      }
    case .restricted, .denied:
      reject()
    default:
      if denied { return }
      guard !locating, task == nil, due <= Date() || due.timeIntervalSinceNow > 1800 else { return }
      locating = true
      deadline = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in
        Task { @MainActor in self?.failed() }
      }
      manager.requestLocation()
    }
  }

  func invalidate() {
    guard manager != nil else { return }
    cancel()
    zone = nil
    due = .distantPast
  }

  private func cancel() {
    deadline?.invalidate()
    manager?.stopUpdatingLocation()
    locating = false
    task?.cancel()
    task = nil
  }

  private func reject() {
    guard !denied else { return }
    cancel()
    point = nil
    city = nil
    zone = nil
    denied = true
    channel.send(["op": "forecast", "issue": "denied"])
  }

  private func failed() {
    guard locating else { return }
    cancel()
    due = Date().addingTimeInterval(300)
    channel.send(["op": "forecast", "issue": "location"])
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    guard manager === self.manager else { return }
    if denied && manager.authorizationStatus != .denied
      && manager.authorizationStatus != .restricted
    {
      denied = false
      due = .distantPast
    }
    sync(true)
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    guard manager === self.manager else { return }
    if manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted {
      reject()
    } else {
      failed()
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard manager === self.manager, locating else { return }
    guard let fix = locations.last, fix.horizontalAccuracy >= 0,
      abs(fix.timestamp.timeIntervalSinceNow) < 600,
      CLLocationCoordinate2DIsValid(fix.coordinate)
    else { return failed() }
    deadline?.invalidate()
    locating = false
    let moved = point.map { fix.distance(from: $0) > 5000 } ?? true
    if moved {
      // Neither the weather provider nor the local state service needs the exact fix.
      let c = fix.coordinate
      point = CLLocation(
        latitude: (c.latitude * 20).rounded() / 20,
        longitude: (c.longitude * 20).rounded() / 20)
      city = nil
      zone = nil
      channel.send(["op": "forecast", "issue": "loading", "moved": true])
    }
    guard let point else { return }
    task = Task {
      if city == nil || zone == nil {
        let place = try? await CLGeocoder().reverseGeocodeLocation(point).first
        guard !Task.isCancelled else { return }
        city = place?.locality ?? place?.subAdministrativeArea ?? place?.administrativeArea
        zone = place?.timeZone?.identifier
      }
      var packet: [String: Any] = ["op": "forecast"]
      packet["city"] = city
      packet["zone"] = zone
      do {
        packet["data"] = try await OpenMeteo.fetch(point, zone: zone)
      } catch {
        packet["issue"] = "network"
      }
      guard !Task.isCancelled else { return }
      due = Date().addingTimeInterval(packet["data"] == nil ? 300 : 1800)
      task = nil
      channel.send(packet)
    }
  }
}

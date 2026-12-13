import SwiftUI

// A single, clipped background layer. The sky underneath still supplies the time of day.
struct BannerWeather: View {
  let weather: String
  let moving: Bool

  private var interval: Double {
    switch weather {
    case "fog", "cloudy": return 1 / 8
    case "snow": return 1 / 12
    default: return 1 / 18
    }
  }

  var body: some View {
    TimelineView(.animation(minimumInterval: interval, paused: !moving)) { timeline in
      let t = moving ? timeline.date.timeIntervalSince1970 : 0
      Canvas { context, size in
        if weather == "fog" {
          mist(&context, size, t)
        } else if weather == "cloudy" {
          clouds(&context, size, t)
        } else {
          precipitation(&context, size, t)
        }
      }
    }.allowsHitTesting(false).accessibilityHidden(true)
  }

  private func clouds(_ c: inout GraphicsContext, _ size: CGSize, _ t: Double) {
    c.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.indigo.opacity(0.17)))
    for i in 0..<6 {
      let x = 55 * Double(i) + 22 * sin(0.11 * t + Double(i))
      let y = i.isMultiple(of: 2) ? -6.0 : size.height + 8
      var bank = Path()
      for j in 0..<4 {
        let r = 16 + 7 * sin(Double(j))
        bank.addEllipse(
          in: CGRect(x: x + 21 * Double(j) - 46, y: y - r, width: r * 2, height: r * 2))
      }
      c.fill(bank, with: .color(.white.opacity(0.13)))
    }
  }

  private func precipitation(_ c: inout GraphicsContext, _ size: CGSize, _ t: Double) {
    let snow = weather == "snow"
    let storm = weather == "storm"
    let tint =
      snow ? Color(red: 0.50, green: 0.64, blue: 0.81) : Color(red: 0.12, green: 0.19, blue: 0.32)
    c.fill(
      Path(CGRect(origin: .zero, size: size)),
      with: .color(tint.opacity(storm ? 0.54 : snow ? 0.23 : 0.32)))

    if storm && moving {
      // Match the web window in src/weather.js.
      let pulse = exp(-4.8 * t.truncatingRemainder(dividingBy: 27))
      c.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.white.opacity(0.19 * pulse)))
    }
    // Keep deterministic positions across SwiftUI updates. Each layer wraps outside the clip.
    for i in 0..<(storm ? 51 : snow ? 28 : 33) {
      let depth = 0.5 + 0.5 * sin(Double(i) * 92.71)
      let speed = snow ? 6 + 8 * depth : (storm ? 64 : 43) + 38 * depth
      let length = (storm ? 6.5 : 4.5) + depth * 5
      let height = size.height + 26
      let offset = Double((i * 61 + i * i * 17) % 113) / 113 * height
      let y = (t * speed + offset).truncatingRemainder(dividingBy: height) - 13
      let slant = storm ? 0.43 : 0.25
      let drift = snow ? 6 * sin(0.62 * t + Double(i)) : -y * slant
      let width = size.width + 20
      let x = (Double(i * 127) + width + drift).truncatingRemainder(dividingBy: width) - 10
      // Preserve contrast in the two lines of copy.
      let margin = min(x - 87, size.width - 8 - x, y - 10, size.height - 9 - y)
      let fade = min(1, max(0, margin / 12))
      let alpha = (0.33 + 0.54 * depth) * (1 - 0.76 * fade)
      if snow {
        let r = 0.65 + depth * 1.05
        if i % 8 == 0 {
          var flake = Path()
          for k in 0..<3 {
            let a = Double(k) * .pi / 3 + t * 0.20 + Double(i)
            let dx = 2.6 * cos(a)
            let dy = 2.6 * sin(a)
            flake.move(to: CGPoint(x: x - dx, y: y - dy))
            flake.addLine(to: CGPoint(x: x + dx, y: y + dy))
          }
          c.stroke(
            flake, with: .color(.white.opacity(alpha)),
            style: StrokeStyle(lineWidth: 0.88, lineCap: .round))
        } else {
          let dot = CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
          c.fill(Path(ellipseIn: dot), with: .color(.white.opacity(alpha)))
        }
      } else {
        let tip = CGPoint(x: x, y: y)
        let tail = CGPoint(x: x + length * slant, y: y - length)
        var streak = Path()
        streak.move(to: tail)
        streak.addLine(to: tip)
        c.stroke(
          streak,
          with: .linearGradient(
            Gradient(colors: [.white.opacity(0), .white.opacity(alpha * 0.88)]),
            startPoint: tail, endPoint: tip),
          style: StrokeStyle(lineWidth: 0.55 + depth * 0.55, lineCap: .round))
      }
    }
  }

  private func mist(_ c: inout GraphicsContext, _ size: CGSize, _ t: Double) {
    let veil = Color(red: 0.56, green: 0.64, blue: 0.72)
    c.fill(Path(CGRect(origin: .zero, size: size)), with: .color(veil.opacity(0.32)))
    // Broad feathered banks drift at different speeds, without full-frame blur.
    for i in 0..<6 {
      let n = Double(i)
      let x = size.width * (0.5 + 0.51 * sin(t * (0.095 + n * 0.012) + n * 2.4))
      let y = (i.isMultiple(of: 2) ? 8 : size.height - 6) + 6 * sin(n + t * 0.21)
      var bank = c
      bank.translateBy(x: x, y: y)
      bank.scaleBy(x: 1, y: i < 3 ? 0.26 : 0.105)
      let radius = 88 + n * 7
      let rect = CGRect(x: -radius, y: -radius, width: radius * 2, height: radius * 2)
      bank.fill(
        Path(ellipseIn: rect),
        with: .radialGradient(
          Gradient(colors: [.white.opacity(i < 3 ? 0.43 : 0.29), .white.opacity(0)]),
          center: .zero, startRadius: 0, endRadius: radius))
    }
  }
}

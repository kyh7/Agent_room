import AVFoundation
import AppKit
import AudioToolbox
import SpriteKit

// MARK: - Presets, Colors & Pure Simulation

enum FireworkPreset: String, CaseIterable {
  case mixed
  case hachi
  case chiikawa
  case usagi
  case jokebear
  case rainbow
  case brocade
  case crossette
  case saturn

  var name: String {
    switch self {
    case .mixed: return "随机混放"
    case .hachi: return "小八轮廓"
    case .chiikawa: return "吉伊轮廓"
    case .usagi: return "乌萨奇轮廓"
    case .jokebear: return "自嘲熊轮廓"
    case .rainbow: return "彩虹千轮"
    case .brocade: return "鎏金锦冠"
    case .crossette: return "子母花束"
    case .saturn: return "星环蝶舞"
    }
  }

  var shortName: String {
    switch self {
    case .mixed: return "随机"
    case .hachi: return "小八"
    case .chiikawa: return "吉伊"
    case .usagi: return "乌萨奇"
    case .jokebear: return "自嘲熊"
    case .rainbow: return "彩虹"
    case .brocade: return "锦冠"
    case .crossette: return "子母"
    case .saturn: return "星环"
    }
  }

  var shellStyle: FireworkShellStyle? {
    switch self {
    case .mixed: return nil
    case .hachi: return .hachi
    case .chiikawa: return .chiikawa
    case .usagi: return .usagi
    case .jokebear: return .jokebear
    case .rainbow: return .rainbow
    case .brocade: return .brocade
    case .crossette: return .crossette
    case .saturn: return .saturn
    }
  }

  var accentColor: FireworkColor {
    switch self {
    case .hachi: return .hachiBlue
    case .chiikawa: return .blush
    case .usagi: return .usagiCream
    case .jokebear: return .warmWhite
    default: return .honey
    }
  }
}

enum FireworkShellStyle: CaseIterable {
  case hachi
  case chiikawa
  case usagi
  case jokebear
  case rainbow
  case brocade
  case crossette
  case saturn

  var isCharacter: Bool {
    switch self {
    case .hachi, .chiikawa, .usagi, .jokebear: return true
    default: return false
    }
  }

  var characterColors: (FireworkColor, FireworkColor)? {
    switch self {
    case .hachi: return (.hachiBlue, .warmWhite)
    case .chiikawa: return (.warmWhite, .blush)
    case .usagi: return (.usagiCream, .blush)
    case .jokebear: return (.warmWhite, .blush)
    default: return nil
    }
  }
}

struct FireworkColor: Equatable {
  let r, g, b: CGFloat

  var nsColor: NSColor {
    NSColor(srgbRed: r, green: g, blue: b, alpha: 1)
  }

  func blended(to other: FireworkColor, fraction t: CGFloat) -> FireworkColor {
    let k = min(1, max(0, t))
    return FireworkColor(
      r: r + (other.r - r) * k,
      g: g + (other.g - g) * k,
      b: b + (other.b - b) * k)
  }

  // Vivid BULE warm-night + Hachiware sky palette.
  static let honey = FireworkColor(r: 1.00, g: 0.79, b: 0.34)
  static let gold = FireworkColor(r: 1.00, g: 0.89, b: 0.50)
  static let coral = FireworkColor(r: 1.00, g: 0.40, b: 0.55)
  static let rose = FireworkColor(r: 1.00, g: 0.54, b: 0.84)
  static let mint = FireworkColor(r: 0.30, g: 0.98, b: 0.80)
  static let hachiBlue = FireworkColor(r: 0.36, g: 0.75, b: 1.00)
  static let usagiCream = FireworkColor(r: 1.00, g: 0.90, b: 0.56)
  static let sky = FireworkColor(r: 0.50, g: 0.82, b: 1.00)
  static let lavender = FireworkColor(r: 0.83, g: 0.54, b: 1.00)
  static let champagne = FireworkColor(r: 1.00, g: 0.96, b: 0.84)
  static let warmWhite = FireworkColor(r: 1.00, g: 0.99, b: 0.95)
  static let blush = FireworkColor(r: 1.00, g: 0.48, b: 0.64)

  static let rainbow: [FireworkColor] = [.coral, .honey, .mint, .sky, .lavender, .rose]

  static let pairs: [(FireworkColor, FireworkColor)] = [
    (.coral, .honey),
    (.mint, .sky),
    (.lavender, .rose),
    (.honey, .champagne),
    (.sky, .rose),
    (.coral, .mint),
  ]
}

// MARK: - Character Silhouette Patterns (Hachi, Chiikawa, Usagi, Joke Bear)

struct ShapedDot {
  let nx, ny: CGFloat
  let color: FireworkColor
  let sizeScale: CGFloat
}

enum CharacterPattern {
  private static func sampleCubic(
    _ p0: (CGFloat, CGFloat), _ c1: (CGFloat, CGFloat), _ c2: (CGFloat, CGFloat),
    _ p1: (CGFloat, CGFloat), steps: Int, includeEnd: Bool = false,
    map: (CGFloat, CGFloat) -> (CGFloat, CGFloat),
    colorFor: (CGFloat, CGFloat) -> FireworkColor,
    size: CGFloat = 1.0
  ) -> [ShapedDot] {
    let total = includeEnd ? steps + 1 : steps
    var out: [ShapedDot] = []
    out.reserveCapacity(total)
    for i in 0..<total {
      let t = CGFloat(i) / CGFloat(steps)
      let u = 1 - t
      let x =
        u * u * u * p0.0 + 3 * u * u * t * c1.0 + 3 * u * t * t * c2.0 + t * t * t * p1.0
      let y =
        u * u * u * p0.1 + 3 * u * u * t * c1.1 + 3 * u * t * t * c2.1 + t * t * t * p1.1
      let (nx, ny) = map(x, y)
      out.append(ShapedDot(nx: nx, ny: ny, color: colorFor(x, y), sizeScale: size))
    }
    return out
  }

  private static func sampleQuad(
    _ p0: (CGFloat, CGFloat), _ c: (CGFloat, CGFloat), _ p1: (CGFloat, CGFloat),
    steps: Int, includeEnd: Bool = false,
    map: (CGFloat, CGFloat) -> (CGFloat, CGFloat),
    color: FireworkColor, size: CGFloat = 1.0
  ) -> [ShapedDot] {
    let total = includeEnd ? steps + 1 : steps
    var out: [ShapedDot] = []
    out.reserveCapacity(total)
    for i in 0..<total {
      let t = CGFloat(i) / CGFloat(steps)
      let u = 1 - t
      let x = u * u * p0.0 + 2 * u * t * c.0 + t * t * p1.0
      let y = u * u * p0.1 + 2 * u * t * c.1 + t * t * p1.1
      let (nx, ny) = map(x, y)
      out.append(ShapedDot(nx: nx, ny: ny, color: color, sizeScale: size))
    }
    return out
  }

  private static func addSparkleEyes(
    to list: inout [ShapedDot], x: CGFloat, y: CGFloat, gleamColor: FireworkColor,
    map: (CGFloat, CGFloat) -> (CGFloat, CGFloat)
  ) {
    for side in [-1.0, 1.0] as [CGFloat] {
      let cx = x * side
      let (topX, topY) = map(cx - 0.14 * side, y - 0.24)
      let (midX, midY) = map(cx, y + 0.04)
      let (lowLX, lowLY) = map(cx - 0.30, y + 0.34)
      let (lowRX, lowRY) = map(cx + 0.30, y + 0.34)
      list.append(ShapedDot(nx: topX, ny: topY, color: .warmWhite, sizeScale: 1.38))
      list.append(ShapedDot(nx: midX, ny: midY, color: .warmWhite, sizeScale: 1.12))
      list.append(ShapedDot(nx: lowLX, ny: lowLY, color: gleamColor, sizeScale: 0.82))
      list.append(ShapedDot(nx: lowRX, ny: lowRY, color: gleamColor, sizeScale: 0.82))
    }
  }

  static func dots(for style: FireworkShellStyle) -> [ShapedDot] {
    switch style {
    case .hachi: return hachi
    case .chiikawa: return chiikawa
    case .usagi: return usagi
    case .jokebear: return jokebear
    default: return hachi
    }
  }

  // 1. 小八 (Hachiware) — exact MenuAvatar.hachi geometry.
  static let hachi: [ShapedDot] = {
    let map: (CGFloat, CGFloat) -> (CGFloat, CGFloat) = { ($0 / 9.6, (11.1 - $1) / 9.6) }
    var list: [ShapedDot] = []
    let rimColor: (CGFloat, CGFloat) -> FireworkColor = { _, y in
      y < 8.1 ? .hachiBlue : .warmWhite
    }

    list += sampleCubic(
      (0, 19.0), (6.25, 19.0), (9.9, 16.5), (9.65, 12.6), steps: 11, map: map, colorFor: rimColor)
    list += sampleCubic(
      (9.65, 12.6), (9.5, 9.75), (8.75, 7.85), (7.75, 6.55), steps: 7, map: map, colorFor: rimColor)
    list += sampleCubic(
      (7.75, 6.55), (7.65, 1.85), (6.15, 1.25), (3.0, 4.05), steps: 11, map: map,
      colorFor: { _, _ in .hachiBlue }, size: 1.06)
    list += sampleQuad(
      (3.0, 4.05), (0, 3.45), (-3.0, 4.05), steps: 6, map: map, color: .hachiBlue, size: 1.05)
    list += sampleCubic(
      (-3.0, 4.05), (-6.15, 1.25), (-7.65, 1.85), (-7.75, 6.55), steps: 11, map: map,
      colorFor: { _, _ in .hachiBlue }, size: 1.06)
    list += sampleCubic(
      (-7.75, 6.55), (-8.75, 7.85), (-9.5, 9.75), (-9.65, 12.6), steps: 7, map: map,
      colorFor: rimColor)
    list += sampleCubic(
      (-9.65, 12.6), (-9.9, 16.5), (-6.25, 19.0), (0, 19.0), steps: 11, map: map,
      colorFor: rimColor)

    // Scalloped blue "八" hairline.
    list += sampleCubic(
      (0, 5.15), (2.3, 7.85), (5.9, 8.85), (8.75, 7.95), steps: 10, map: map,
      colorFor: { _, _ in .hachiBlue }, size: 1.08)
    list += sampleCubic(
      (0, 5.15), (-2.3, 7.85), (-5.9, 8.85), (-8.75, 7.95), steps: 10, map: map,
      colorFor: { _, _ in .hachiBlue }, size: 1.08)

    for side in [-1.0, 1.0] as [CGFloat] {
      for pt in [(5.8, 4.3), (4.6, 5.3), (6.5, 5.9), (3.0, 5.7), (5.4, 6.7)] as [(CGFloat, CGFloat)]
      {
        let (nx, ny) = map(pt.0 * side, pt.1)
        list.append(ShapedDot(nx: nx, ny: ny, color: .sky, sizeScale: 0.88))
      }
      for pt in [(2.75, 9.22), (3.42, 9.36)] as [(CGFloat, CGFloat)] {
        let (bx, by) = map(pt.0 * side, pt.1)
        list.append(ShapedDot(nx: bx, ny: by, color: .hachiBlue, sizeScale: 0.72))
      }
      for dx in [-0.92, 0.0, 0.92] as [CGFloat] {
        let (nx, ny) = map((6.25 + dx) * side, 13.55)
        list.append(ShapedDot(nx: nx, ny: ny, color: .blush, sizeScale: 1.05))
      }
    }

    addSparkleEyes(to: &list, x: 3.45, y: 11.75, gleamColor: .sky, map: map)

    let (noseX, noseY) = map(0, 13.52)
    list.append(ShapedDot(nx: noseX, ny: noseY, color: .warmWhite, sizeScale: 0.78))
    list += sampleQuad(
      (-1.72, 14.12), (-0.86, 15.05), (0, 14.08), steps: 4, map: map, color: .warmWhite, size: 0.88)
    list += sampleQuad(
      (0, 14.08), (0.86, 15.05), (1.72, 14.12), steps: 4, includeEnd: true, map: map,
      color: .warmWhite, size: 0.88)
    list += sampleQuad(
      (-0.95, 15.22), (0, 16.45), (0.95, 15.22), steps: 3, includeEnd: true, map: map,
      color: .blush, size: 0.84)
    return list
  }()

  // 2. 吉伊 (Chiikawa) — plump wide snow-white mochi face, tiny round ears, gentle brows, closed ω + chin dimple.
  static let chiikawa: [ShapedDot] = {
    let map: (CGFloat, CGFloat) -> (CGFloat, CGFloat) = { ($0 / 9.8, (11.5 - $1) / 9.8) }
    var list: [ShapedDot] = []
    let white: (CGFloat, CGFloat) -> FireworkColor = { _, _ in .warmWhite }

    // Plump wide face & two small round ears.
    list += sampleCubic(
      (0, 18.6), (6.6, 18.6), (10.1, 15.8), (9.75, 11.9), steps: 12, map: map, colorFor: white)
    list += sampleCubic(
      (9.75, 11.9), (9.55, 8.85), (8.0, 6.8), (5.85, 6.05), steps: 8, map: map, colorFor: white)
    // Right small round ear (tight petite Chiikawa ear).
    list += sampleCubic(
      (5.85, 6.05), (6.75, 5.15), (6.05, 3.65), (4.75, 3.70), steps: 5, map: map, colorFor: white,
      size: 1.04)
    list += sampleCubic(
      (4.75, 3.70), (3.85, 3.75), (3.55, 4.45), (3.65, 5.15), steps: 4, map: map, colorFor: white,
      size: 1.04)
    // Crown between ears.
    list += sampleQuad((3.65, 5.15), (0, 4.55), (-3.65, 5.15), steps: 8, map: map, color: .warmWhite)
    // Left small round ear.
    list += sampleCubic(
      (-3.65, 5.15), (-3.55, 4.45), (-3.85, 3.75), (-4.75, 3.70), steps: 4, map: map,
      colorFor: white, size: 1.04)
    list += sampleCubic(
      (-4.75, 3.70), (-6.05, 3.65), (-6.75, 5.15), (-5.85, 6.05), steps: 5, map: map,
      colorFor: white, size: 1.04)
    // Left cheek & chin.
    list += sampleCubic(
      (-5.85, 6.05), (-8.0, 6.8), (-9.55, 8.85), (-9.75, 11.9), steps: 8, map: map, colorFor: white)
    list += sampleCubic(
      (-9.75, 11.9), (-10.1, 15.8), (-6.6, 18.6), (0, 18.6), steps: 12, map: map, colorFor: white)

    // Gentle slightly drooping short brows + soft rosy oval cheek blushes.
    for side in [-1.0, 1.0] as [CGFloat] {
      list += sampleQuad(
        (2.25 * side, 9.25), (2.95 * side, 9.35), (3.55 * side, 9.65), steps: 2, includeEnd: true,
        map: map, color: .warmWhite, size: 0.72)
      for dx in [-0.95, 0.0, 0.95] as [CGFloat] {
        let (nx, ny) = map((5.95 + dx) * side, 13.50)
        list.append(ShapedDot(nx: nx, ny: ny, color: .blush, sizeScale: 1.18))
      }
    }

    addSparkleEyes(to: &list, x: 3.25, y: 11.85, gleamColor: .sky, map: map)

    // Tiny closed ω cat-smile + cute chin dimple dot.
    let (noseX, noseY) = map(0, 13.35)
    list.append(ShapedDot(nx: noseX, ny: noseY, color: .warmWhite, sizeScale: 0.76))
    list += sampleQuad(
      (-1.42, 13.72), (-0.72, 14.52), (0, 13.68), steps: 3, map: map, color: .warmWhite, size: 0.86)
    list += sampleQuad(
      (0, 13.68), (0.72, 14.52), (1.42, 13.72), steps: 3, includeEnd: true, map: map,
      color: .warmWhite, size: 0.86)
    let (chinX, chinY) = map(0, 15.15)
    list.append(ShapedDot(nx: chinX, ny: chinY, color: .warmWhite, sizeScale: 0.68))
    return list
  }()

  // 3. 乌萨奇 (Usagi) — cream-yellow face, tall close-set bunny ears w/ pink inner ears, sweeping brows, open happy mouth.
  static let usagi: [ShapedDot] = {
    let map: (CGFloat, CGFloat) -> (CGFloat, CGFloat) = { ($0 / 9.8, (10.5 - $1) / 9.8) }
    var list: [ShapedDot] = []
    let cream: (CGFloat, CGFloat) -> FireworkColor = { _, _ in .usagiCream }

    // Round plump cream-yellow face.
    list += sampleCubic(
      (2.75, 7.35), (6.95, 7.95), (9.35, 10.45), (9.25, 13.6), steps: 11, map: map,
      colorFor: cream)
    list += sampleCubic(
      (9.25, 13.6), (9.15, 17.1), (5.75, 19.1), (0, 19.1), steps: 11, map: map, colorFor: cream)
    list += sampleCubic(
      (0, 19.1), (-5.75, 19.1), (-9.15, 17.1), (-9.25, 13.6), steps: 11, map: map, colorFor: cream)
    list += sampleCubic(
      (-9.25, 13.6), (-9.35, 10.45), (-6.95, 7.95), (-2.75, 7.35), steps: 11, map: map,
      colorFor: cream)

    // Small crown bridge between the two close-set ears.
    let (bridgeX, bridgeY) = map(0, 7.12)
    list.append(ShapedDot(nx: bridgeX, ny: bridgeY, color: .usagiCream, sizeScale: 0.90))

    // Two tall upright close-set bunny ears + rosy pink inner ear stripes.
    for side in [-1.0, 1.0] as [CGFloat] {
      list += sampleCubic(
        (0.32 * side, 7.05), (0.22 * side, 4.0), (0.38 * side, 0.75), (1.45 * side, 0.55), steps: 10,
        map: map, colorFor: cream, size: 1.04)
      list += sampleCubic(
        (1.45 * side, 0.55), (2.70 * side, 0.75), (3.08 * side, 3.95), (2.75 * side, 7.35),
        steps: 10, includeEnd: true, map: map, colorFor: cream, size: 1.04)
      // Pink inner ear glow with clean margin from outer rim.
      for y in [2.35, 3.45, 4.55, 5.65, 6.60] as [CGFloat] {
        let (nx, ny) = map(1.62 * side, y)
        list.append(ShapedDot(nx: nx, ny: ny, color: .blush, sizeScale: 0.88))
      }
      // Iconic long sweeping arched Usagi eyebrows.
      list += sampleCubic(
        (1.95 * side, 9.25), (4.15 * side, 9.15), (5.75 * side, 10.45), (5.95 * side, 12.15),
        steps: 7, includeEnd: true, map: map, colorFor: { _, _ in .warmWhite }, size: 0.80)
      // Pink cheek blushes.
      for dx in [-0.90, 0.0, 0.90] as [CGFloat] {
        let (nx, ny) = map((6.10 + dx) * side, 14.62)
        list.append(ShapedDot(nx: nx, ny: ny, color: .blush, sizeScale: 1.15))
      }
    }

    addSparkleEyes(to: &list, x: 3.05, y: 12.95, gleamColor: .honey, map: map)

    // Happy open mouth with ω upper lip, bright pink tongue & chin dimple.
    list += sampleQuad(
      (-1.45, 14.95), (-0.72, 15.72), (0, 14.88), steps: 3, map: map, color: .warmWhite, size: 0.84)
    list += sampleQuad(
      (0, 14.88), (0.72, 15.72), (1.45, 14.95), steps: 3, includeEnd: true, map: map,
      color: .warmWhite, size: 0.84)
    list += sampleCubic(
      (-1.05, 15.3), (-1.10, 17.35), (1.10, 17.35), (1.05, 15.3), steps: 6, includeEnd: true,
      map: map, colorFor: { _, _ in .warmWhite }, size: 0.80)
    let (tongueX, tongueY) = map(0, 16.25)
    list.append(ShapedDot(nx: tongueX, ny: tongueY, color: .blush, sizeScale: 1.24))
    let (chinX, chinY) = map(0, 17.95)
    list.append(ShapedDot(nx: chinX, ny: chinY, color: .usagiCream, sizeScale: 0.66))
    return list
  }()

  // 4. 自嘲熊 (Joke Bear) — broad white bear head, round wide-set bear ears, NO brows, tiny close-set dot eyes, bear nose + open pink tongue.
  static let jokebear: [ShapedDot] = {
    let map: (CGFloat, CGFloat) -> (CGFloat, CGFloat) = { ($0 / 9.8, (11.5 - $1) / 9.8) }
    var list: [ShapedDot] = []
    let white: (CGFloat, CGFloat) -> FireworkColor = { _, _ in .warmWhite }

    // Broad bear-mochi head + wide-set round bear ears.
    list += sampleCubic(
      (0, 18.65), (6.95, 18.65), (10.25, 15.65), (9.85, 11.7), steps: 12, map: map, colorFor: white)
    list += sampleCubic(
      (9.85, 11.7), (9.55, 8.6), (8.25, 6.6), (6.35, 5.75), steps: 8, map: map, colorFor: white)
    // Right small round bear ear (gentle semicircular dome perched on head).
    list += sampleCubic(
      (6.45, 5.75), (7.15, 4.95), (6.55, 3.70), (5.35, 3.75), steps: 5, map: map, colorFor: white,
      size: 1.04)
    list += sampleCubic(
      (5.35, 3.75), (4.55, 3.80), (4.20, 4.35), (4.25, 4.95), steps: 4, map: map, colorFor: white,
      size: 1.04)
    // Smooth wide crown between bear ears.
    list += sampleQuad((4.25, 4.95), (0, 4.25), (-4.25, 4.95), steps: 9, map: map, color: .warmWhite)
    // Left bear ear.
    list += sampleCubic(
      (-4.25, 4.95), (-4.20, 4.35), (-4.55, 3.80), (-5.35, 3.75), steps: 4, map: map,
      colorFor: white, size: 1.04)
    list += sampleCubic(
      (-5.35, 3.75), (-6.55, 3.70), (-7.15, 4.95), (-6.45, 5.75), steps: 5, map: map,
      colorFor: white, size: 1.04)
    // Left cheek & chin.
    list += sampleCubic(
      (-6.45, 5.75), (-8.25, 6.6), (-9.55, 8.6), (-9.85, 11.7), steps: 8, map: map, colorFor: white)
    list += sampleCubic(
      (-9.85, 11.7), (-10.25, 15.65), (-6.95, 18.65), (0, 18.65), steps: 12, map: map,
      colorFor: white)

    // Tiny close-set solid dot eyes (no eyebrows!) + high rosy pink cheeks flanking the nose.
    for side in [-1.0, 1.0] as [CGFloat] {
      let (ex, ey) = map(1.98 * side, 10.48)
      list.append(ShapedDot(nx: ex, ny: ey, color: .warmWhite, sizeScale: 1.44))
      let (ex2, ey2) = map(1.98 * side, 10.68)
      list.append(ShapedDot(nx: ex2, ny: ey2, color: .sky, sizeScale: 0.72))

      // High, prominent rosy pink cheek ovals right beside nose & mouth.
      for dx in [-0.95, 0.0, 0.95] as [CGFloat] {
        let (nx, ny) = map((5.05 + dx) * side, 12.55)
        list.append(ShapedDot(nx: nx, ny: ny, color: .blush, sizeScale: 1.22))
      }
    }

    // Compact cute bear nose + tidy ω upper lip + small rosy tongue (matching reference proportions).
    for pt in [(-0.32, 12.32), (0, 12.28), (0.32, 12.32), (0, 12.70), (0, 13.22)] as [(CGFloat, CGFloat)]
    {
      let (nx, ny) = map(pt.0, pt.1)
      list.append(ShapedDot(nx: nx, ny: ny, color: .warmWhite, sizeScale: 0.92))
    }
    list += sampleQuad(
      (-1.42, 13.62), (-0.72, 14.32), (0, 13.52), steps: 3, map: map, color: .warmWhite, size: 0.84)
    list += sampleQuad(
      (0, 13.52), (0.72, 14.32), (1.42, 13.62), steps: 3, includeEnd: true, map: map,
      color: .warmWhite, size: 0.84)
    // Neat small rosy tongue tucked snugly beneath the ω lip (no oversized white double-wall).
    list += sampleQuad(
      (-0.62, 14.38), (0, 15.42), (0.62, 14.38), steps: 2, includeEnd: true, map: map,
      color: .blush, size: 0.96)
    let (tongueCoreX, tongueCoreY) = map(0, 14.55)
    list.append(ShapedDot(nx: tongueCoreX, ny: tongueCoreY, color: .blush, sizeScale: 0.92))
    return list
  }()
}

// Keep alias for existing references.
enum HachiPattern {
  static var dots: [ShapedDot] { CharacterPattern.hachi }
}

struct FireworkRocket {
  var x, y: CGFloat
  var vx, vy: CGFloat
  let targetY: CGFloat
  let charge: CGFloat
  let primary: FireworkColor
  let secondary: FireworkColor
  let style: FireworkShellStyle
  var age: CGFloat = 0
  let flightTime: CGFloat
  var trailCarry: CGFloat = 0
}

enum FireworkParticleKind {
  case star
  case streak
  case ember
  case crackleSeed
  case subBurst
  case strobe
  case shaped
}

struct FireworkParticle {
  var x, y: CGFloat
  var vx, vy: CGFloat
  var age: CGFloat
  let lifetime: CGFloat
  let drag: CGFloat
  let gravity: CGFloat
  let baseSize: CGFloat
  let color: FireworkColor
  let endColor: FireworkColor?
  let kind: FireworkParticleKind
  let flickerPhase: CGFloat
  let flickerSpeed: CGFloat
  var tailCarry: CGFloat = 0
}

struct FireworkFlash {
  let x, y: CGFloat
  var age: CGFloat = 0
  let lifetime: CGFloat
  let maxRadius: CGFloat
  let color: FireworkColor
  let additive: Bool
}

struct FireworkAudioCue: Equatable {
  enum Kind: Equatable { case launch, burst, crackle }
  let kind: Kind
  let pan: Float
  let intensity: Float
}

struct CelebrationShot {
  let delay: TimeInterval
  let nx, ny: CGFloat
  let charge: CGFloat
  let style: FireworkShellStyle
  let primary: FireworkColor
  let secondary: FireworkColor
}

/// Deterministic, headless-testable firework particle physics.
final class FireworkSimulation {
  static let maxRockets = 28
  static let maxParticles = 2600
  static let maxHoldDuration: CGFloat = 1.45

  private(set) var rockets: [FireworkRocket] = []
  private(set) var particles: [FireworkParticle] = []
  private(set) var flashes: [FireworkFlash] = []
  private var paletteIndex = 0
  private var mixedStyleIndex = 0

  private static let mixedCycle: [FireworkShellStyle] = [
    .rainbow, .hachi, .brocade, .chiikawa, .crossette, .usagi, .saturn, .jokebear,
  ]

  var isActive: Bool {
    !rockets.isEmpty || !particles.isEmpty || !flashes.isEmpty
  }

  static func normalizedCharge(holdDuration: TimeInterval) -> CGFloat {
    let clamped = max(0, CGFloat(holdDuration) - 0.14)
    let linear = min(1, clamped / maxHoldDuration)
    return 1 - pow(1 - linear, 1.65)
  }

  /// Generates well-separated panoramic target points for Spacebar multi-point volleys.
  static func volleyTargets(count: Int, bounds: CGSize) -> [CGPoint] {
    let n = max(1, count)
    let marginX = max(84, bounds.width * 0.11)
    let usableW = max(120, bounds.width - marginX * 2)
    let slotW = usableW / CGFloat(n)
    let minY = max(150, bounds.height * 0.44)
    let maxY = max(minY + 40, bounds.height * 0.82)
    var points: [CGPoint] = []
    points.reserveCapacity(n)
    for i in 0..<n {
      let jitterX = CGFloat.random(in: (-slotW * 0.30)...(slotW * 0.30))
      let x = marginX + (CGFloat(i) + 0.5) * slotW + jitterX
      let y = CGFloat.random(in: minY...maxY)
      points.append(CGPoint(x: x, y: y))
    }
    return points.shuffled()
  }

  static func volleyCount(for charge: CGFloat) -> Int {
    charge >= 0.78 ? 7 : charge >= 0.40 ? 6 : 5
  }

  static func celebrationSalvo(for preset: FireworkPreset) -> [CelebrationShot] {
    if let chosen = preset.shellStyle {
      if let pair = chosen.characterColors {
        return [
          CelebrationShot(
            delay: 0.00, nx: 0.24, ny: 0.65, charge: 0.40, style: .rainbow,
            primary: .sky, secondary: .champagne),
          CelebrationShot(
            delay: 0.45, nx: 0.76, ny: 0.67, charge: 0.42, style: .saturn,
            primary: .coral, secondary: .honey),
          CelebrationShot(
            delay: 1.15, nx: 0.34, ny: 0.72, charge: 0.55, style: chosen,
            primary: pair.0, secondary: pair.1),
          CelebrationShot(
            delay: 1.75, nx: 0.68, ny: 0.70, charge: 0.55, style: chosen,
            primary: pair.0, secondary: pair.1),
          CelebrationShot(
            delay: 2.65, nx: 0.50, ny: 0.66, charge: 1.00, style: chosen,
            primary: pair.0, secondary: pair.1),
        ]
      }
      return [
        CelebrationShot(
          delay: 0.00, nx: 0.26, ny: 0.66, charge: 0.42, style: chosen,
          primary: .coral, secondary: .honey),
        CelebrationShot(
          delay: 0.52, nx: 0.74, ny: 0.69, charge: 0.46, style: chosen,
          primary: .mint, secondary: .sky),
        CelebrationShot(
          delay: 1.15, nx: 0.38, ny: 0.75, charge: 0.60, style: chosen,
          primary: .lavender, secondary: .rose),
        CelebrationShot(
          delay: 1.75, nx: 0.63, ny: 0.72, charge: 0.62, style: chosen,
          primary: .honey, secondary: .champagne),
        CelebrationShot(
          delay: 2.55, nx: 0.22, ny: 0.62, charge: 0.48, style: chosen,
          primary: .sky, secondary: .rose),
        CelebrationShot(
          delay: 2.70, nx: 0.78, ny: 0.64, charge: 0.48, style: chosen,
          primary: .coral, secondary: .mint),
        CelebrationShot(
          delay: 3.35, nx: 0.50, ny: 0.66, charge: 1.00, style: .hachi,
          primary: .hachiBlue, secondary: .warmWhite),
      ]
    }

    // Default mixed celebration: multi-style colorful buildup + grand centerpiece Hachi finale.
    return [
      CelebrationShot(
        delay: 0.00, nx: 0.25, ny: 0.66, charge: 0.45, style: .rainbow,
        primary: .coral, secondary: .honey),
      CelebrationShot(
        delay: 0.48, nx: 0.75, ny: 0.70, charge: 0.48, style: .saturn,
        primary: .sky, secondary: .rose),
      CelebrationShot(
        delay: 1.08, nx: 0.38, ny: 0.75, charge: 0.60, style: .crossette,
        primary: .mint, secondary: .lavender),
      CelebrationShot(
        delay: 1.68, nx: 0.64, ny: 0.73, charge: 0.65, style: .brocade,
        primary: .honey, secondary: .champagne),
      CelebrationShot(
        delay: 2.42, nx: 0.22, ny: 0.62, charge: 0.48, style: .rainbow,
        primary: .lavender, secondary: .mint),
      CelebrationShot(
        delay: 2.56, nx: 0.78, ny: 0.64, charge: 0.50, style: .saturn,
        primary: .coral, secondary: .gold),
      CelebrationShot(
        delay: 3.28, nx: 0.50, ny: 0.65, charge: 1.00, style: .hachi,
        primary: .hachiBlue, secondary: .warmWhite),
    ]
  }

  @discardableResult
  func launch(
    target: CGPoint,
    bounds: CGSize,
    charge rawCharge: CGFloat,
    preset: FireworkPreset = .mixed,
    style forcedStyle: FireworkShellStyle? = nil,
    colors: (FireworkColor, FireworkColor)? = nil
  ) -> FireworkAudioCue {
    let charge = min(1, max(0, rawCharge))
    let clampedX = min(max(target.x, 44), max(44, bounds.width - 44))
    let clampedY = min(max(target.y, 110), max(110, bounds.height - 64))
    let startX = clampedX + CGFloat.random(in: -38...38)
    let startY: CGFloat = 12
    let dy = max(56, clampedY - startY)
    let flight = min(0.58, max(0.24, 0.20 + (dy / max(bounds.height, 480)) * 0.40))
    let rocketGravity: CGFloat = 520
    let vx = (clampedX - startX) / flight
    let vy = (dy + 0.5 * rocketGravity * flight * flight) / flight

    let style: FireworkShellStyle
    if let forcedStyle {
      style = forcedStyle
    } else if let chosen = preset.shellStyle {
      style = chosen
    } else {
      style = Self.mixedCycle[mixedStyleIndex % Self.mixedCycle.count]
      mixedStyleIndex += 1
    }

    let pair: (FireworkColor, FireworkColor)
    if let colors {
      pair = colors
    } else if let charColors = style.characterColors {
      pair = charColors
    } else if style == .brocade {
      pair = (.honey, .champagne)
    } else {
      pair = FireworkColor.pairs[paletteIndex % FireworkColor.pairs.count]
      paletteIndex += 1
    }

    if rockets.count >= Self.maxRockets { rockets.removeFirst() }
    rockets.append(
      FireworkRocket(
        x: startX, y: startY, vx: vx, vy: vy, targetY: clampedY, charge: charge,
        primary: pair.0, secondary: pair.1, style: style, flightTime: flight))

    let pan = Self.panFor(x: clampedX, width: bounds.width)
    return FireworkAudioCue(kind: .launch, pan: pan, intensity: Float(0.58 + 0.42 * charge))
  }

  func step(dt rawDt: CGFloat, bounds: CGSize) -> [FireworkAudioCue] {
    let dt = min(max(rawDt, 0), 1 / 20)
    guard dt > 0 else { return [] }
    var cues: [FireworkAudioCue] = []
    let rocketGravity: CGFloat = 520

    var nextRockets: [FireworkRocket] = []
    nextRockets.reserveCapacity(rockets.count)
    for var r in rockets {
      r.age += dt
      r.x += r.vx * dt
      r.y += r.vy * dt - 0.5 * rocketGravity * dt * dt
      r.vy -= rocketGravity * dt

      r.trailCarry += dt * (54 + 28 * r.charge)
      while r.trailCarry >= 1 {
        r.trailCarry -= 1
        appendParticle(
          FireworkParticle(
            x: r.x + CGFloat.random(in: -3...3),
            y: r.y + CGFloat.random(in: -3...3),
            vx: -r.vx * 0.14 + CGFloat.random(in: -24...24),
            vy: -r.vy * 0.12 + CGFloat.random(in: -32...10),
            age: 0,
            lifetime: CGFloat.random(in: 0.24...0.46),
            drag: 3.3,
            gravity: 155,
            baseSize: CGFloat.random(in: 5...8.5) + r.charge * 2.5,
            color: r.style.characterColors?.0 ?? .gold,
            endColor: .champagne,
            kind: .ember,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 18...28)))
      }

      if r.age >= r.flightTime {
        burst(rocket: r, bounds: bounds, cues: &cues)
      } else {
        nextRockets.append(r)
      }
    }
    rockets = nextRockets

    var spawned: [FireworkParticle] = []
    var crackleTriggered = false
    var crackleX: CGFloat = 0
    var subBurstTriggered = false
    var subBurstX: CGFloat = 0
    var nextParticles: [FireworkParticle] = []
    nextParticles.reserveCapacity(particles.count)

    for var p in particles {
      p.age += dt
      if p.age >= p.lifetime {
        if p.kind == .crackleSeed {
          crackleTriggered = true
          crackleX = p.x
          for _ in 0..<6 {
            let a = CGFloat.random(in: 0...(2 * .pi))
            let s = CGFloat.random(in: 28...98)
            spawned.append(
              FireworkParticle(
                x: p.x, y: p.y, vx: cos(a) * s, vy: sin(a) * s, age: 0,
                lifetime: CGFloat.random(in: 0.24...0.44), drag: 4.0, gravity: 140,
                baseSize: CGFloat.random(in: 5.5...9.0), color: .warmWhite, endColor: p.color,
                kind: .strobe,
                flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
                flickerSpeed: CGFloat.random(in: 30...45)))
          }
        } else if p.kind == .subBurst {
          // Crossette secondary miniature bouquet burst!
          subBurstTriggered = true
          subBurstX = p.x
          flashes.append(
            FireworkFlash(
              x: p.x, y: p.y, lifetime: 0.24, maxRadius: 72, color: p.color, additive: true))
          let miniCount = 12
          let accent = p.endColor ?? .champagne
          for k in 0..<miniCount {
            let a = (CGFloat(k) / CGFloat(miniCount)) * 2 * .pi + CGFloat.random(in: -0.14...0.14)
            let s = CGFloat.random(in: 75...145)
            spawned.append(
              FireworkParticle(
                x: p.x, y: p.y, vx: cos(a) * s + p.vx * 0.22, vy: sin(a) * s + p.vy * 0.22,
                age: 0, lifetime: CGFloat.random(in: 0.78...1.25), drag: 2.1, gravity: 150,
                baseSize: CGFloat.random(in: 9.5...13.5), color: k % 3 == 0 ? accent : p.color,
                endColor: .champagne, kind: .streak,
                flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
                flickerSpeed: CGFloat.random(in: 18...28)))
          }
        }
        continue
      }

      let damp = exp(-p.drag * dt)
      p.vx *= damp
      p.vy = p.vy * damp - p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt

      if (p.kind == .streak || p.kind == .subBurst) && p.age < p.lifetime * 0.74 {
        p.tailCarry += dt * (p.kind == .subBurst ? 26 : 18)
        if p.tailCarry >= 1 {
          p.tailCarry -= 1
          spawned.append(
            FireworkParticle(
              x: p.x, y: p.y,
              vx: p.vx * 0.08 + CGFloat.random(in: -12...12),
              vy: p.vy * 0.08 + CGFloat.random(in: -12...12),
              age: 0, lifetime: CGFloat.random(in: 0.26...0.50), drag: 3.6, gravity: 95,
              baseSize: max(4.2, p.baseSize * 0.48), color: p.color, endColor: .champagne,
              kind: .ember,
              flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
              flickerSpeed: CGFloat.random(in: 16...26)))
        }
      }

      nextParticles.append(p)
    }

    particles = nextParticles
    for s in spawned { appendParticle(s) }
    if subBurstTriggered {
      cues.append(
        FireworkAudioCue(
          kind: .crackle, pan: Self.panFor(x: subBurstX, width: bounds.width), intensity: 0.85))
    } else if crackleTriggered {
      cues.append(
        FireworkAudioCue(
          kind: .crackle, pan: Self.panFor(x: crackleX, width: bounds.width), intensity: 0.68))
    }

    flashes = flashes.compactMap { flash in
      var f = flash
      f.age += dt
      return f.age < f.lifetime ? f : nil
    }

    return cues
  }

  func reset() {
    rockets.removeAll(keepingCapacity: false)
    particles.removeAll(keepingCapacity: false)
    flashes.removeAll(keepingCapacity: false)
  }

  private func burst(rocket r: FireworkRocket, bounds: CGSize, cues: inout [FireworkAudioCue]) {
    let scale = 0.86 + 0.96 * r.charge
    let baseRadius = 225 * scale
    let count = Int((72 + 96 * r.charge).rounded())

    // Dual-layer flash: soft alpha veil (visible on light windows) + additive radiant core.
    flashes.append(
      FireworkFlash(
        x: r.x, y: r.y, lifetime: 0.48 + 0.18 * r.charge, maxRadius: baseRadius * 1.25,
        color: r.primary, additive: false))
    flashes.append(
      FireworkFlash(
        x: r.x, y: r.y, lifetime: 0.34 + 0.12 * r.charge, maxRadius: baseRadius * 0.88,
        color: r.secondary, additive: true))
    flashes.append(
      FireworkFlash(
        x: r.x, y: r.y, lifetime: 0.22 + 0.06 * r.charge, maxRadius: baseRadius * 0.46,
        color: .warmWhite, additive: true))

    switch r.style {
    case .hachi, .chiikawa, .usagi, .jokebear:
      spawnCharacter(rocket: r, radius: baseRadius * 0.84)

    case .rainbow:
      spawnRainbow(rocket: r, baseRadius: baseRadius, count: count)

    case .brocade:
      spawnBrocade(rocket: r, baseRadius: baseRadius * 1.18, count: count)

    case .crossette:
      spawnCrossette(rocket: r, baseRadius: baseRadius)

    case .saturn:
      spawnSaturn(rocket: r, baseRadius: baseRadius, count: count)
    }

    // High-charge bursts add crisp sparkling crackle seeds.
    if r.charge >= 0.48 && r.style != .crossette {
      let seeds = Int((8 + 12 * (r.charge - 0.48) / 0.52).rounded())
      for i in 0..<seeds {
        let angle = (CGFloat(i) / CGFloat(seeds)) * 2 * .pi + CGFloat.random(in: -0.22...0.22)
        let speed = baseRadius * CGFloat.random(in: 0.72...1.18)
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 0.60...1.02), drag: 1.55, gravity: 170,
            baseSize: 7.5, color: FireworkColor.rainbow[i % FireworkColor.rainbow.count],
            endColor: .warmWhite, kind: .crackleSeed,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)), flickerSpeed: 28))
      }
    }

    cues.append(
      FireworkAudioCue(
        kind: .burst, pan: Self.panFor(x: r.x, width: bounds.width),
        intensity: Float(0.68 + 0.32 * r.charge)))
  }

  private func spawnCharacter(rocket r: FireworkRocket, radius: CGFloat) {
    // High-drag Katamono physics: expands swiftly to radius = v / drag and holds a crisp face.
    let drag: CGFloat = 3.15
    let velocityScale = radius * drag
    let dotBase = 11.5 + 4.5 * r.charge
    let life = 2.05 + 0.55 * r.charge

    for dot in CharacterPattern.dots(for: r.style) {
      let jitterX = CGFloat.random(in: -0.010...0.010)
      let jitterY = CGFloat.random(in: -0.010...0.010)
      let endColor: FireworkColor =
        dot.color == .hachiBlue ? .sky
        : dot.color == .blush ? .rose
        : dot.color == .usagiCream ? .gold
        : .champagne
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y,
          vx: (dot.nx + jitterX) * velocityScale,
          vy: (dot.ny + jitterY) * velocityScale,
          age: 0,
          lifetime: life + CGFloat.random(in: -0.14...0.22),
          drag: drag,
          gravity: 34,
          baseSize: dotBase * dot.sizeScale,
          color: dot.color,
          endColor: endColor,
          kind: .shaped,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
          flickerSpeed: CGFloat.random(in: 14...22)))
    }

    // Charged / finale Hachi adds an outer festive pastel star halo framing the face.
    if r.charge >= 0.42 {
      let haloCount = Int((34 + 34 * r.charge).rounded())
      for i in 0..<haloCount {
        let angle = (CGFloat(i) / CGFloat(haloCount)) * 2 * .pi + CGFloat.random(in: -0.04...0.04)
        let speed = radius * 1.48 * CGFloat.random(in: 0.94...1.08)
        let hue = FireworkColor.rainbow[i % FireworkColor.rainbow.count]
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
            age: 0, lifetime: CGFloat.random(in: 1.55...2.15), drag: 1.45, gravity: 155,
            baseSize: CGFloat.random(in: 10.5...14.5), color: hue, endColor: .champagne,
            kind: .streak,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 18...28)))
      }
    }
  }

  private func spawnRainbow(rocket r: FireworkRocket, baseRadius: CGFloat, count: Int) {
    let palette = FireworkColor.rainbow
    let goldenAngle: CGFloat = 2.39996323
    let outerCount = Int(Double(count) * 0.72)
    let innerCount = max(28, count - outerCount)

    // Outer vivid rainbow petals with streaks & color-shifting tails.
    for i in 0..<outerCount {
      let angle = (CGFloat(i) / CGFloat(outerCount)) * 2 * .pi + CGFloat.random(in: -0.05...0.05)
      let sector = (i * palette.count / outerCount) % palette.count
      let color = palette[sector]
      let nextColor = palette[(sector + 1) % palette.count]
      let ringScale: CGFloat = i % 3 == 0 ? 0.76 : 1.08
      let speed = baseRadius * ringScale * CGFloat.random(in: 0.90...1.12)
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 1.45...2.10) + 0.35 * r.charge,
          drag: 1.42, gravity: 165,
          baseSize: CGFloat.random(in: 12...17) * (0.9 + 0.25 * r.charge),
          color: color, endColor: nextColor, kind: .streak,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
          flickerSpeed: CGFloat.random(in: 16...26)))
    }

    // Inner 3D Fibonacci core flower in warm gold/champagne/rose.
    for i in 0..<innerCount {
      let u = (CGFloat(i) + 0.5) / CGFloat(innerCount)
      let ring = sqrt(max(0, 1 - pow(1 - 2 * u, 2)))
      let angle = CGFloat(i) * goldenAngle + CGFloat.random(in: -0.10...0.10)
      let speed = baseRadius * (0.28 + 0.42 * ring) * CGFloat.random(in: 0.90...1.10)
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 1.15...1.75) + 0.30 * r.charge,
          drag: 1.75, gravity: 150,
          baseSize: CGFloat.random(in: 10.5...14.5),
          color: i % 2 == 0 ? .gold : palette[i % palette.count],
          endColor: .champagne, kind: .star,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
          flickerSpeed: CGFloat.random(in: 20...30)))
    }
  }

  private func spawnBrocade(rocket r: FireworkRocket, baseRadius: CGFloat, count: Int) {
    let strands = Int(Double(count) * 0.90)
    // Lush sweeping golden waterfall strands with glitter strobe finish.
    for i in 0..<strands {
      let angle = (CGFloat(i) / CGFloat(strands)) * 2 * .pi + CGFloat.random(in: -0.07...0.07)
      let layer: CGFloat = i % 4 == 0 ? 0.64 : 1.0
      let speed = baseRadius * layer * CGFloat.random(in: 0.78...1.12)
      let isStrobe = i % 3 == 0
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed + 42,
          age: 0, lifetime: CGFloat.random(in: 2.05...2.85) + 0.45 * r.charge,
          drag: 1.08, gravity: 245,
          baseSize: CGFloat.random(in: 11.5...16.5) * (0.92 + 0.25 * r.charge),
          color: i % 5 == 0 ? .champagne : .honey,
          endColor: isStrobe ? .warmWhite : .gold,
          kind: isStrobe ? .strobe : .streak,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
          flickerSpeed: isStrobe ? CGFloat.random(in: 28...44) : CGFloat.random(in: 14...22)))
    }

    // Jewel-toned contrast core inside the golden brocade crown.
    let coreCount = Int((22 + 24 * r.charge).rounded())
    let coreHue: FireworkColor = Bool.random() ? .coral : .lavender
    for i in 0..<coreCount {
      let angle = (CGFloat(i) / CGFloat(coreCount)) * 2 * .pi
      let speed = baseRadius * 0.42 * CGFloat.random(in: 0.85...1.12)
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 1.05...1.55), drag: 1.85, gravity: 145,
          baseSize: CGFloat.random(in: 11...15), color: coreHue, endColor: .rose, kind: .star,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)), flickerSpeed: 22))
    }
  }

  private func spawnCrossette(rocket r: FireworkRocket, baseRadius: CGFloat) {
    let carriers = Int((10 + 10 * r.charge).rounded())
    let palette = FireworkColor.rainbow
    for i in 0..<carriers {
      let angle = (CGFloat(i) / CGFloat(carriers)) * 2 * .pi + CGFloat.random(in: -0.09...0.09)
      let speed = baseRadius * CGFloat.random(in: 0.82...1.16)
      let color = palette[i % palette.count]
      let accent = palette[(i + 2) % palette.count]
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 0.42...0.60), drag: 1.35, gravity: 140,
          baseSize: 15.5 + 3.5 * r.charge, color: color, endColor: accent, kind: .subBurst,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)), flickerSpeed: 20))
    }

    // Center accent flower that blooms immediately while the sub-bursts fly outward.
    let centerCount = Int((26 + 24 * r.charge).rounded())
    for i in 0..<centerCount {
      let angle = (CGFloat(i) / CGFloat(centerCount)) * 2 * .pi
      let speed = baseRadius * 0.48 * CGFloat.random(in: 0.84...1.12)
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 1.15...1.65), drag: 1.80, gravity: 145,
          baseSize: CGFloat.random(in: 10...14), color: .gold, endColor: .champagne, kind: .star,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)), flickerSpeed: 20))
    }
  }

  private func spawnSaturn(rocket r: FireworkRocket, baseRadius: CGFloat, count: Int) {
    let ringCount = Int(Double(count) * 0.52)
    let coreCount = max(28, count - ringCount)
    let tilt = CGFloat.random(in: -0.58...0.58)
    let flatten: CGFloat = CGFloat.random(in: 0.30...0.44)

    func addRing(tiltAngle: CGFloat, color: FireworkColor, endColor: FireworkColor, radiusScale: CGFloat) {
      let ct = cos(tiltAngle)
      let st = sin(tiltAngle)
      for i in 0..<ringCount {
        let a = (CGFloat(i) / CGFloat(ringCount)) * 2 * .pi
        let lx = cos(a) * baseRadius * radiusScale
        let ly = sin(a) * baseRadius * radiusScale * flatten
        let vx = lx * ct - ly * st
        let vy = lx * st + ly * ct
        appendParticle(
          FireworkParticle(
            x: r.x, y: r.y, vx: vx, vy: vy,
            age: 0, lifetime: CGFloat.random(in: 1.45...1.95) + 0.30 * r.charge,
            drag: 1.50, gravity: 135,
            baseSize: CGFloat.random(in: 11.5...15.5), color: color, endColor: endColor,
            kind: .streak,
            flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
            flickerSpeed: CGFloat.random(in: 18...26)))
      }
    }

    addRing(tiltAngle: tilt, color: r.primary, endColor: .champagne, radiusScale: 1.24)
    if r.charge >= 0.45 {
      addRing(
        tiltAngle: tilt + .pi / 2.2, color: r.secondary, endColor: .gold, radiusScale: 1.12)
    }

    // Contrasting saturated planet core.
    let goldenAngle: CGFloat = 2.39996323
    for i in 0..<coreCount {
      let u = (CGFloat(i) + 0.5) / CGFloat(coreCount)
      let rad = sqrt(max(0, 1 - pow(1 - 2 * u, 2)))
      let angle = CGFloat(i) * goldenAngle
      let speed = baseRadius * (0.25 + 0.44 * rad) * CGFloat.random(in: 0.90...1.10)
      appendParticle(
        FireworkParticle(
          x: r.x, y: r.y, vx: cos(angle) * speed, vy: sin(angle) * speed,
          age: 0, lifetime: CGFloat.random(in: 1.25...1.85) + 0.25 * r.charge,
          drag: 1.72, gravity: 155,
          baseSize: CGFloat.random(in: 10.5...14.5),
          color: i % 3 == 0 ? .gold : r.secondary, endColor: .rose, kind: .star,
          flickerPhase: CGFloat.random(in: 0...(2 * .pi)),
          flickerSpeed: CGFloat.random(in: 18...28)))
    }
  }

  private func appendParticle(_ particle: FireworkParticle) {
    if particles.count >= Self.maxParticles {
      particles.removeFirst()
    }
    particles.append(particle)
  }

  static func panFor(x: CGFloat, width: CGFloat) -> Float {
    guard width > 0 else { return 0 }
    let n = Float(min(1, max(0, x / width)))
    return (n * 2 - 1) * 0.72
  }
}

// MARK: - Procedural Audio Synthesizer

/// Pure voice-pool & coalescing scheduler so rapid volleys never steal active voices or clip.
struct FireworkVoiceAllocator {
  let capacity: Int
  private(set) var freeAt: [TimeInterval]
  private var lastAt: [FireworkAudioCue.Kind: TimeInterval] = [:]

  init(capacity: Int = 18) {
    self.capacity = capacity
    self.freeAt = Array(repeating: 0, count: capacity)
  }

  mutating func reset() {
    freeAt = Array(repeating: 0, count: capacity)
    lastAt.removeAll(keepingCapacity: false)
  }

  /// Returns (voiceIndex, activeScale) when a cue should play, or nil if coalesced / pool full.
  mutating func acquire(
    kind: FireworkAudioCue.Kind, now: TimeInterval, duration: TimeInterval
  ) -> (index: Int, gainScale: Float)? {
    let minGap: TimeInterval
    let reserveForBursts: Int
    switch kind {
    case .launch:
      minGap = 0.055
      reserveForBursts = 4
    case .burst:
      minGap = 0.045
      reserveForBursts = 0
    case .crackle:
      minGap = 0.065
      reserveForBursts = 4
    }

    if let prev = lastAt[kind], now - prev < minGap { return nil }

    var freeCount = 0
    var chosen: Int?
    for i in 0..<capacity where freeAt[i] <= now {
      if chosen == nil { chosen = i }
      freeCount += 1
    }
    guard let idx = chosen, freeCount > reserveForBursts else { return nil }

    let activeCount = capacity - freeCount
    let scale = 1.0 / sqrt(Float(activeCount + 1))
    // Keep a 40ms safety margin past buffer end so a voice is never reused mid-flush.
    freeAt[idx] = now + duration + 0.04
    lastAt[kind] = now
    return (idx, scale)
  }
}

/// Lazily initialized AVAudioEngine synthesizer; stops hardware engine automatically when idle.
final class FireworkAudio {
  private static let sampleRate: Double = 44_100
  private static let variationCount = 3
  private static let voiceCount = 18
  private var engine: AVAudioEngine?
  private var subMixer: AVAudioMixerNode?
  private var limiter: AVAudioUnitEffect?
  private var players: [AVAudioPlayerNode] = []
  private var allocator = FireworkVoiceAllocator(capacity: voiceCount)
  private var launchBuffers: [AVAudioPCMBuffer] = []
  private var burstBuffers: [AVAudioPCMBuffer] = []
  private var crackleBuffers: [AVAudioPCMBuffer] = []
  private var launchVariant = 0
  private var burstVariant = 0
  private var crackleVariant = 0
  private var idleWorkItem: DispatchWorkItem?

  var volume: Float = 0.65 {
    didSet {
      volume = min(1, max(0, volume))
      engine?.mainMixerNode.outputVolume = muted ? 0 : volume
      if !isAudible { stop() }
    }
  }

  var muted = false {
    didSet {
      engine?.mainMixerNode.outputVolume = muted ? 0 : volume
      if !isAudible { stop() }
    }
  }

  var isAudible: Bool { !muted && volume > 0.005 }
  var isRunning: Bool { engine?.isRunning == true }

  func play(_ cue: FireworkAudioCue) {
    guard isAudible else { return }
    guard ensureEngine() else { return }
    guard !players.isEmpty else { return }

    let buffer: AVAudioPCMBuffer?
    let baseGain: Float
    switch cue.kind {
    case .launch:
      buffer = launchBuffers[launchVariant % launchBuffers.count]
      baseGain = 0.26
    case .burst:
      buffer = burstBuffers[burstVariant % burstBuffers.count]
      baseGain = 0.80
    case .crackle:
      buffer = crackleBuffers[crackleVariant % crackleBuffers.count]
      baseGain = 0.32
    }
    guard let buffer else { return }

    let duration = Double(buffer.frameLength) / Self.sampleRate
    guard let slot = allocator.acquire(kind: cue.kind, now: CACurrentMediaTime(), duration: duration)
    else { return }

    switch cue.kind {
    case .launch: launchVariant += 1
    case .burst: burstVariant += 1
    case .crackle: crackleVariant += 1
    }

    // Voice is guaranteed idle; never call player.stop() on active waveforms (avoids click/pop).
    let player = players[slot.index]
    player.pan = cue.pan
    player.volume = min(0.92, baseGain * cue.intensity * slot.gainScale)
    player.scheduleBuffer(buffer, at: nil, options: [], completionHandler: nil)
    if !player.isPlaying { player.play() }
    scheduleIdleStop()
  }

  func stop() {
    idleWorkItem?.cancel()
    idleWorkItem = nil
    for p in players { p.stop() }
    engine?.stop()
    engine = nil
    subMixer = nil
    limiter = nil
    players.removeAll(keepingCapacity: false)
    allocator.reset()
  }

  private func scheduleIdleStop() {
    idleWorkItem?.cancel()
    let item = DispatchWorkItem { [weak self] in self?.stop() }
    idleWorkItem = item
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.8, execute: item)
  }

  private func ensureEngine() -> Bool {
    if let engine, engine.isRunning { return true }
    let format = AVAudioFormat(standardFormatWithSampleRate: Self.sampleRate, channels: 2)!
    if launchBuffers.isEmpty {
      launchBuffers = (0..<Self.variationCount).map {
        Self.makeLaunchBuffer(format: format, variant: $0)
      }
    }
    if burstBuffers.isEmpty {
      burstBuffers = (0..<Self.variationCount).map {
        Self.makeBurstBuffer(format: format, variant: $0)
      }
    }
    if crackleBuffers.isEmpty {
      crackleBuffers = (0..<Self.variationCount).map {
        Self.makeCrackleBuffer(format: format, variant: $0)
      }
    }

    let newEngine = AVAudioEngine()
    let newSubMixer = AVAudioMixerNode()
    // +25% overall loudness boost pre-limiter so single shots gain full headroom while volleys stay clip-free.
    newSubMixer.outputVolume = 1.25
    // Native Peak Limiter prevents DAC hard clipping when rapid volleys stack together.
    let newLimiter = AVAudioUnitEffect(
      audioComponentDescription: AudioComponentDescription(
        componentType: kAudioUnitType_Effect,
        componentSubType: kAudioUnitSubType_PeakLimiter,
        componentManufacturer: kAudioUnitManufacturer_Apple,
        componentFlags: 0,
        componentFlagsMask: 0))

    newEngine.attach(newSubMixer)
    newEngine.attach(newLimiter)

    var voices: [AVAudioPlayerNode] = []
    voices.reserveCapacity(Self.voiceCount)
    for _ in 0..<Self.voiceCount {
      let node = AVAudioPlayerNode()
      newEngine.attach(node)
      newEngine.connect(node, to: newSubMixer, format: format)
      voices.append(node)
    }
    newEngine.connect(newSubMixer, to: newLimiter, format: format)
    newEngine.connect(newLimiter, to: newEngine.mainMixerNode, format: format)
    newEngine.mainMixerNode.outputVolume = muted ? 0 : volume

    do {
      try newEngine.start()
      engine = newEngine
      subMixer = newSubMixer
      limiter = newLimiter
      players = voices
      allocator.reset()
      return true
    } catch {
      newEngine.stop()
      return false
    }
  }

  /// Soft muffled air puff + silky breathy rising whoosh (no synthetic sine whistle).
  static func makeLaunchBuffer(format: AVAudioFormat, variant: Int = 0) -> AVAudioPCMBuffer {
    let duration = 0.44 + Double(variant) * 0.04
    let count = Int(sampleRate * duration)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]

    var sL: UInt64 = 0x5EED_1A04 &+ UInt64(variant) &* 0x9E37_79B9
    var sR: UInt64 = 0x7A21_4C89 &+ UInt64(variant) &* 0x85EB_CA6B
    var lp1L: Float = 0, lp2L: Float = 0, hpL: Float = 0, puffL: Float = 0
    var lp1R: Float = 0, lp2R: Float = 0, hpR: Float = 0, puffR: Float = 0
    let toneShift: Float = 0.90 + Float(variant) * 0.10

    for i in 0..<count {
      let t = Float(i) / Float(sampleRate)
      let p = Float(i) / Float(count)
      // Gentle cosine bell envelope so ascent enters and leaves airily.
      let rushEnv = pow(sin(p * .pi), 1.35) * pow(1 - p * 0.65, 0.7)
      // Very soft distant mortar puff at liftoff (first ~70ms).
      let puffAttack = min(1, t / 0.014)
      let puffEnv = puffAttack * exp(-t * 28.0)

      // Smooth 2-pole lowpass + gentle highpass for warm silky air texture.
      let cutoff = (0.045 + 0.085 * sin(p * .pi * 0.85)) * toneShift

      let nL = nextNoise(&sL)
      lp1L += (nL - lp1L) * cutoff
      lp2L += (lp1L - lp2L) * cutoff
      hpL += (lp2L - hpL) * 0.018
      puffL += (nL - puffL) * 0.022
      let outL = (lp2L - hpL) * 0.85 * rushEnv + puffL * 1.15 * puffEnv

      let nR = nextNoise(&sR)
      lp1R += (nR - lp1R) * cutoff
      lp2R += (lp1R - lp2R) * cutoff
      hpR += (lp2R - hpR) * 0.018
      puffR += (nR - puffR) * 0.022
      let outR = (lp2R - hpR) * 0.85 * rushEnv + puffR * 1.15 * puffEnv

      // Blend slightly for natural centered airiness with wide stereo halo.
      left[i] = tanh((outL * 0.82 + outR * 0.18) * 1.1) * 0.52
      right[i] = tanh((outR * 0.82 + outL * 0.18) * 1.1) * 0.52
    }
    return buffer
  }

  /// Balanced V1.5 burst: crisp warm punch + plush stereo night-sky tail.
  static func makeBurstBuffer(format: AVAudioFormat, variant: Int = 0) -> AVAudioPCMBuffer {
    let count = Int(sampleRate * 1.18)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]

    var sL: UInt64 = 0xB00B_7711 &+ UInt64(variant) &* 0x517C_C1B7
    var sR: UInt64 = 0xB00B_9933 &+ UInt64(variant) &* 0x2545_F491
    var low1L: Float = 0, low2L: Float = 0, midL: Float = 0
    var low1R: Float = 0, low2R: Float = 0, midR: Float = 0
    var phase: Float = 0

    for i in 0..<count {
      let t = Float(i) / Float(sampleRate)
      let p = Float(i) / Float(count)
      let rise = t < 0.013 ? 0.5 - 0.5 * cos(t / 0.013 * .pi) : 1.0
      let endFade = p > 0.84 ? max(0, (1 - p) / 0.16) : 1.0

      // Softer, rounder low-end thump (~half of v1 punch).
      let freq = 36 + 54 * exp(-t * 15)
      phase += 2 * .pi * freq / Float(sampleRate)
      let sub = sin(phase) * rise * exp(-t * 7.2) * 0.34

      // Warm darkening shockwave + open-sky air bloom.
      let lowCut: Float = 0.024 + 0.036 * exp(-t * 5.2)
      let airCut: Float = 0.045 + 0.175 * exp(-t * 5.8)
      let shockEnv = rise * exp(-t * 3.4) * endFade
      let airEnv = rise * exp(-t * 5.1) * endFade
      let tailEnv = rise * (1 - exp(-t * 14)) * exp(-t * 2.2) * endFade

      let nL = nextNoise(&sL)
      low1L += (nL - low1L) * lowCut
      low2L += (low1L - low2L) * lowCut
      midL += (nL - midL) * airCut
      let rawL =
        sub + low2L * 1.95 * shockEnv + (midL - low2L) * 0.56 * airEnv + low2L * 0.65 * tailEnv

      let nR = nextNoise(&sR)
      low1R += (nR - low1R) * lowCut
      low2R += (low1R - low2R) * lowCut
      midR += (nR - midR) * airCut
      let rawR =
        sub + low2R * 1.95 * shockEnv + (midR - low2R) * 0.56 * airEnv + low2R * 0.65 * tailEnv

      let mono = (rawL + rawR) * 0.5
      let width: Float = 0.16 + 0.42 * min(1, t * 2.6)
      let mixL = mono + (rawL - mono) * width
      let mixR = mono + (rawR - mono) * width
      left[i] = tanh(mixL * 1.04) * 0.82
      right[i] = tanh(mixR * 1.04) * 0.82
    }
    return buffer
  }

  /// Delicate sparse starlight crackle grains (no harsh digital static spikes).
  static func makeCrackleBuffer(format: AVAudioFormat, variant: Int = 0) -> AVAudioPCMBuffer {
    let duration = 0.76 + Double(variant) * 0.06
    let count = Int(sampleRate * duration)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
    buffer.frameLength = AVAudioFrameCount(count)
    let left = buffer.floatChannelData![0]
    let right = buffer.floatChannelData![1]

    for i in 0..<count {
      left[i] = 0
      right[i] = 0
    }

    var state: UInt64 = 0xC4AC_9921 &+ UInt64(variant) &* 0x9E37_79B9
    // Schedule 22 gentle, warm micro-pops distributed smoothly over time and stereo field.
    let popCount = 22
    for _ in 0..<popCount {
      let u = abs(nextNoise(&state))
      let start = Int(Float(count - 800) * (0.04 + 0.86 * u))
      let len = 180 + Int(abs(nextNoise(&state)) * 220)  // ~4–9ms soft resonant grain
      let amp: Float = 0.14 + abs(nextNoise(&state)) * 0.22
      let pan: Float = nextNoise(&state) * 0.7
      let gainL = amp * sqrt(max(0, 0.5 - pan * 0.5))
      let gainR = amp * sqrt(max(0, 0.5 + pan * 0.5))
      let cut: Float = 0.16 + abs(nextNoise(&state)) * 0.20

      var lp: Float = 0
      var hp: Float = 0
      let end = min(count, start + len)
      for i in start..<end {
        let p = Float(i - start) / Float(max(1, len))
        let env = sin(p * .pi) * pow(1 - p, 1.3)
        let n = nextNoise(&state)
        lp += (n - lp) * cut
        hp += (lp - hp) * 0.08
        let grain = (lp - hp) * env * 6.2
        left[i] += grain * gainL
        right[i] += grain * gainR
      }
    }

    // Add a faint warm shimmering sizzle bed and soft-limit.
    var bedL: Float = 0, bedR: Float = 0, hpL: Float = 0, hpR: Float = 0
    for i in 0..<count {
      let p = Float(i) / Float(count)
      let env = sin(p * .pi) * pow(1 - p, 0.8)
      let nL = nextNoise(&state)
      let nR = nextNoise(&state)
      bedL += (nL - bedL) * 0.16
      hpL += (bedL - hpL) * 0.05
      bedR += (nR - bedR) * 0.16
      hpR += (bedR - hpR) * 0.05
      left[i] = tanh((left[i] + (bedL - hpL) * 0.18 * env) * 1.15) * 0.58
      right[i] = tanh((right[i] + (bedR - hpR) * 0.18 * env) * 1.15) * 0.58
    }
    return buffer
  }

  private static func nextNoise(_ state: inout UInt64) -> Float {
    state = state &* 6364136223846793005 &+ 1442695040888963407
    let bits = Int32(truncatingIfNeeded: state >> 33)
    return Float(bits) / Float(Int32.max)
  }
}

// MARK: - Runtime CoreGraphics Textures

private struct FireworkTextures {
  let spark: SKTexture
  let glow: SKTexture
  let streak: SKTexture
  let ring: SKTexture

  init() {
    spark = Self.makeRadial(size: 64, coreStop: 0.30, midAlpha: 0.82)
    glow = Self.makeRadial(size: 128, coreStop: 0.08, midAlpha: 0.32)
    streak = Self.makeStreak(width: 80, height: 24)
    ring = Self.makeRing(size: 128)
  }

  private static func makeRadial(size: Int, coreStop: CGFloat, midAlpha: CGFloat) -> SKTexture {
    let image = NSImage(size: NSSize(width: size, height: size), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let space = CGColorSpaceCreateDeviceRGB()
      let colors = [
        NSColor(white: 1, alpha: 1).cgColor,
        NSColor(white: 1, alpha: midAlpha).cgColor,
        NSColor(white: 1, alpha: 0).cgColor,
      ] as CFArray
      let locations: [CGFloat] = [0, coreStop, 1]
      guard let grad = CGGradient(colorsSpace: space, colors: colors, locations: locations) else {
        return false
      }
      let center = CGPoint(x: rect.midX, y: rect.midY)
      ctx.drawRadialGradient(
        grad, startCenter: center, startRadius: 0, endCenter: center, endRadius: rect.width / 2,
        options: [])
      return true
    }
    return SKTexture(image: image)
  }

  private static func makeStreak(width: Int, height: Int) -> SKTexture {
    let image = NSImage(size: NSSize(width: width, height: height), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let space = CGColorSpaceCreateDeviceRGB()
      let head = CGPoint(x: rect.width * 0.80, y: rect.midY)
      let tailGrad = CGGradient(
        colorsSpace: space,
        colors: [
          NSColor(white: 1, alpha: 0).cgColor,
          NSColor(white: 1, alpha: 0.68).cgColor,
          NSColor(white: 1, alpha: 0.98).cgColor,
        ] as CFArray,
        locations: [0, 0.56, 1])!
      ctx.saveGState()
      let path = CGMutablePath()
      path.move(to: CGPoint(x: 2, y: rect.midY))
      path.addQuadCurve(
        to: CGPoint(x: head.x, y: rect.midY + rect.height * 0.34),
        control: CGPoint(x: rect.width * 0.45, y: rect.midY + rect.height * 0.24))
      path.addArc(
        center: head, radius: rect.height * 0.34, startAngle: .pi / 2, endAngle: -.pi / 2,
        clockwise: true)
      path.addQuadCurve(
        to: CGPoint(x: 2, y: rect.midY),
        control: CGPoint(x: rect.width * 0.45, y: rect.midY - rect.height * 0.24))
      path.closeSubpath()
      ctx.addPath(path)
      ctx.clip()
      ctx.drawLinearGradient(
        tailGrad, start: CGPoint(x: 0, y: rect.midY), end: CGPoint(x: rect.maxX, y: rect.midY),
        options: [])
      ctx.restoreGState()

      let headGrad = CGGradient(
        colorsSpace: space,
        colors: [NSColor(white: 1, alpha: 1).cgColor, NSColor(white: 1, alpha: 0).cgColor]
          as CFArray,
        locations: [0, 1])!
      ctx.drawRadialGradient(
        headGrad, startCenter: head, startRadius: 0, endCenter: head, endRadius: rect.height * 0.5,
        options: [])
      return true
    }
    return SKTexture(image: image)
  }

  private static func makeRing(size: Int) -> SKTexture {
    let image = NSImage(size: NSSize(width: size, height: size), flipped: false) { rect in
      guard let ctx = NSGraphicsContext.current?.cgContext else { return false }
      let inset = rect.insetBy(dx: 14, dy: 14)
      ctx.setStrokeColor(NSColor(white: 1, alpha: 0.92).cgColor)
      ctx.setLineWidth(3.0)
      ctx.setShadow(offset: .zero, blur: 8, color: NSColor(white: 1, alpha: 0.85).cgColor)
      ctx.strokeEllipse(in: inset)
      return true
    }
    return SKTexture(image: image)
  }
}

// MARK: - SpriteKit Scene & Interactive View

private final class FireworkScene: SKScene {
  let simulation = FireworkSimulation()
  private let textures = FireworkTextures()
  private var lastUpdate: TimeInterval = 0
  private var rocketPool: [SKSpriteNode] = []
  private var particlePool: [SKSpriteNode] = []
  private var flashPool: [SKSpriteNode] = []
  private var chargeRingPool: [SKSpriteNode] = []
  private var chargeCorePool: [SKSpriteNode] = []
  private var chargeOrigin: CGPoint?
  private var chargeStart: TimeInterval = 0
  private var volleyPoints: [CGPoint] = []
  private var volleyStart: TimeInterval?

  var activePreset: FireworkPreset = .mixed
  var onAudioCue: ((FireworkAudioCue) -> Void)?
  var onIdle: (() -> Void)?
  var hasPendingWork = false

  override init(size: CGSize) {
    super.init(size: size)
    backgroundColor = .clear
    scaleMode = .resizeFill
  }

  required init?(coder aDecoder: NSCoder) { nil }

  func beginCharge(at point: CGPoint) {
    chargeOrigin = point
    chargeStart = CACurrentMediaTime()
  }

  func updateCharge(to point: CGPoint) {
    guard chargeOrigin != nil else { return }
    chargeOrigin = point
  }

  func releaseCharge(at point: CGPoint) {
    guard chargeOrigin != nil else { return }
    let held = CACurrentMediaTime() - chargeStart
    chargeOrigin = nil
    let charge = FireworkSimulation.normalizedCharge(holdDuration: held)
    launch(at: point, charge: charge)
  }

  func beginVolleyCharge() {
    guard volleyStart == nil else { return }
    volleyPoints = FireworkSimulation.volleyTargets(count: 7, bounds: size)
    volleyStart = CACurrentMediaTime()
  }

  func releaseVolleyCharge() {
    guard let start = volleyStart else { return }
    let held = CACurrentMediaTime() - start
    let points = volleyPoints
    volleyStart = nil
    volleyPoints.removeAll(keepingCapacity: false)
    let charge = FireworkSimulation.normalizedCharge(holdDuration: held)
    let count = min(points.count, FireworkSimulation.volleyCount(for: charge))
    for i in 0..<count {
      launch(at: points[i], charge: charge)
    }
  }

  func cancelCharge() {
    chargeOrigin = nil
    volleyStart = nil
    volleyPoints.removeAll(keepingCapacity: false)
    hideTail(chargeRingPool, from: 0)
    hideTail(chargeCorePool, from: 0)
  }

  func launch(
    at point: CGPoint,
    charge: CGFloat,
    style: FireworkShellStyle? = nil,
    colors: (FireworkColor, FireworkColor)? = nil
  ) {
    let cue = simulation.launch(
      target: point, bounds: size, charge: charge, preset: activePreset,
      style: style, colors: colors)
    onAudioCue?(cue)
  }

  override func update(_ currentTime: TimeInterval) {
    let dt: CGFloat = lastUpdate > 0 ? CGFloat(currentTime - lastUpdate) : 1 / 60
    lastUpdate = currentTime

    let cues = simulation.step(dt: dt, bounds: size)
    for cue in cues { onAudioCue?(cue) }

    syncChargeRings(now: CACurrentMediaTime())
    syncFlashes()
    syncRockets()
    syncParticles()

    if !simulation.isActive && chargeOrigin == nil && volleyStart == nil && !hasPendingWork {
      onIdle?()
    }
  }

  private func syncChargeRings(now: TimeInterval) {
    var active: [(CGPoint, CGFloat, TimeInterval)] = []
    if let origin = chargeOrigin {
      let held = now - chargeStart
      if held >= 0.12 {
        active.append((origin, FireworkSimulation.normalizedCharge(holdDuration: held), held))
      }
    }
    if let start = volleyStart {
      let held = now - start
      if held >= 0.12 {
        let charge = FireworkSimulation.normalizedCharge(holdDuration: held)
        let count = min(volleyPoints.count, FireworkSimulation.volleyCount(for: charge))
        for i in 0..<count {
          active.append((volleyPoints[i], charge, held + Double(i) * 0.18))
        }
      }
    }

    ensurePool(&chargeRingPool, count: active.count, texture: textures.ring, z: 20)
    ensurePool(&chargeCorePool, count: active.count, texture: textures.spark, z: 21)
    let ringColor = activePreset.accentColor.nsColor

    for (i, item) in active.enumerated() {
      let (origin, charge, phase) = item
      let pulse = 1 + 0.06 * sin(CGFloat(phase) * 11)
      let diameter = (30 + 62 * charge) * pulse

      let ring = chargeRingPool[i]
      ring.isHidden = false
      ring.position = origin
      ring.size = CGSize(width: diameter, height: diameter)
      ring.color = ringColor
      ring.colorBlendFactor = 1
      ring.alpha = min(0.90, 0.36 + 0.54 * charge)

      let core = chargeCorePool[i]
      core.isHidden = false
      core.position = origin
      let coreSize = 10 + 18 * charge
      core.size = CGSize(width: coreSize, height: coreSize)
      core.color = FireworkColor.warmWhite.nsColor
      core.colorBlendFactor = 1
      core.alpha = 0.55 + 0.45 * charge
    }
    hideTail(chargeRingPool, from: active.count)
    hideTail(chargeCorePool, from: active.count)
  }

  private func syncFlashes() {
    ensurePool(&flashPool, count: simulation.flashes.count, texture: textures.glow, z: 2)
    for (i, f) in simulation.flashes.enumerated() {
      let node = flashPool[i]
      let p = min(1, f.age / f.lifetime)
      let ease = 1 - pow(1 - p, 2.5)
      let diameter = f.maxRadius * (0.45 + 1.55 * ease)
      node.isHidden = false
      node.position = CGPoint(x: f.x, y: f.y)
      node.size = CGSize(width: diameter, height: diameter)
      node.color = f.color.nsColor
      node.colorBlendFactor = f.additive ? 0.65 : 0.85
      node.blendMode = f.additive ? .add : .alpha
      node.alpha = pow(1 - p, 2.0) * (f.additive ? 0.62 : 0.44)
    }
    hideTail(flashPool, from: simulation.flashes.count)
  }

  private func syncRockets() {
    ensurePool(&rocketPool, count: simulation.rockets.count, texture: textures.streak, z: 8)
    for (i, r) in simulation.rockets.enumerated() {
      let node = rocketPool[i]
      node.isHidden = false
      node.position = CGPoint(x: r.x, y: r.y)
      let len = 28 + 16 * r.charge
      node.size = CGSize(width: len, height: 9 + 3.5 * r.charge)
      node.zRotation = atan2(r.vy, r.vx)
      node.color = (r.style.characterColors?.0 ?? .warmWhite).nsColor
      node.colorBlendFactor = 0.55
      node.alpha = 0.98
    }
    hideTail(rocketPool, from: simulation.rockets.count)
  }

  private func syncParticles() {
    ensurePool(&particlePool, count: simulation.particles.count, texture: textures.spark, z: 10)
    for (i, p) in simulation.particles.enumerated() {
      let node = particlePool[i]
      let t = min(1, p.age / p.lifetime)
      let fade: CGFloat
      if t < 0.07 {
        fade = t / 0.07
      } else if p.kind == .shaped {
        // Hold bright shape through peak, then dissolve gently in the final 35%.
        fade = t < 0.64 ? 1.0 : pow(1 - (t - 0.64) / 0.36, 1.4)
      } else {
        fade = pow(1 - (t - 0.07) / 0.93, 1.50)
      }

      let shimmer: CGFloat
      if p.kind == .strobe {
        let wave = sin(p.age * p.flickerSpeed + p.flickerPhase)
        shimmer = t > 0.32 ? (wave > 0.1 ? 1.0 : 0.22) : 1.0
      } else if p.kind == .shaped {
        shimmer = t > 0.55 ? (0.72 + 0.28 * sin(p.age * p.flickerSpeed + p.flickerPhase)) : 1.0
      } else {
        shimmer = t > 0.55 ? (0.62 + 0.38 * sin(p.age * p.flickerSpeed + p.flickerPhase)) : 1.0
      }

      let alpha = max(0, min(1, fade * shimmer))
      let displayColor = p.endColor.map { p.color.blended(to: $0, fraction: pow(t, 1.2)) } ?? p.color

      node.isHidden = false
      node.position = CGPoint(x: p.x, y: p.y)
      node.color = displayColor.nsColor
      node.colorBlendFactor = p.kind == .shaped ? 0.94 : min(0.96, 0.22 + 0.74 * t)
      node.alpha = alpha
      node.blendMode = p.kind == .strobe ? .add : .alpha

      if p.kind == .streak || p.kind == .subBurst {
        if node.texture !== textures.streak { node.texture = textures.streak }
        let speed = hypot(p.vx, p.vy)
        let length = max(p.baseSize * 1.25, min(p.baseSize * 4.0, speed * 0.16))
        let thickness = max(3.2, p.baseSize * (0.48 + 0.36 * (1 - t)))
        node.size = CGSize(width: length, height: thickness)
        node.zRotation = atan2(p.vy, p.vx)
      } else {
        if node.texture !== textures.spark { node.texture = textures.spark }
        let scaleFactor: CGFloat = p.kind == .shaped ? (0.88 + 0.22 * (1 - t)) : (0.58 + 0.56 * (1 - t))
        let s = max(2.4, p.baseSize * scaleFactor)
        node.size = CGSize(width: s, height: s)
        node.zRotation = 0
      }
    }
    hideTail(particlePool, from: simulation.particles.count)
  }

  private func ensurePool(
    _ pool: inout [SKSpriteNode], count: Int, texture: SKTexture, z: CGFloat
  ) {
    while pool.count < count {
      let node = SKSpriteNode(texture: texture)
      node.isHidden = true
      node.zPosition = z
      addChild(node)
      pool.append(node)
    }
  }

  private func hideTail(_ pool: [SKSpriteNode], from index: Int) {
    guard index < pool.count else { return }
    for i in index..<pool.count { pool[i].isHidden = true }
  }
}

private final class FireworkSKView: SKView {
  var interactive = false
  var onBeginCharge: ((CGPoint) -> Void)?
  var onUpdateCharge: ((CGPoint) -> Void)?
  var onReleaseCharge: ((CGPoint) -> Void)?
  var onBeginVolley: (() -> Void)?
  var onReleaseVolley: (() -> Void)?
  var onEscape: (() -> Void)?
  var onToggleMute: (() -> Void)?
  var onSelectPreset: ((FireworkPreset) -> Void)?

  override var acceptsFirstResponder: Bool { interactive }
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { interactive }

  private func scenePoint(_ event: NSEvent) -> CGPoint {
    let viewPt = convert(event.locationInWindow, from: nil)
    return scene?.convertPoint(fromView: viewPt) ?? viewPt
  }

  override func mouseDown(with event: NSEvent) {
    guard interactive else { return }
    window?.makeKey()
    onBeginCharge?(scenePoint(event))
  }

  override func mouseDragged(with event: NSEvent) {
    guard interactive else { return }
    onUpdateCharge?(scenePoint(event))
  }

  override func mouseUp(with event: NSEvent) {
    guard interactive else { return }
    onReleaseCharge?(scenePoint(event))
  }

  override func keyDown(with event: NSEvent) {
    guard interactive else { return }
    if event.keyCode == 53 {
      onEscape?()
      return
    }
    if event.keyCode == 49 {
      if !event.isARepeat { onBeginVolley?() }
      return
    }
    guard let key = event.charactersIgnoringModifiers?.lowercased() else { return }
    if key == "m" {
      onToggleMute?()
      return
    }
    if let digit = Int(key), digit >= 1 && digit <= FireworkPreset.allCases.count {
      onSelectPreset?(FireworkPreset.allCases[digit - 1])
    }
  }

  override func keyUp(with event: NSEvent) {
    guard interactive else { return }
    if event.keyCode == 49 {
      onReleaseVolley?()
    }
  }
}

private final class FireworkOverlayWindow: NSWindow {
  var allowsKey: Bool

  init(screen: NSScreen, interactive: Bool) {
    self.allowsKey = interactive
    super.init(
      contentRect: screen.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    setFrame(screen.frame, display: false)
    isOpaque = false
    backgroundColor = .clear
    hasShadow = false
    isReleasedWhenClosed = false
    ignoresMouseEvents = !interactive
    // Above normal windows and floating palettes, just below the macOS menu bar.
    level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - 1)
    collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient, .ignoresCycle]
  }

  override var canBecomeKey: Bool { allowsKey }
  override var canBecomeMain: Bool { allowsKey }
}

// MARK: - Free Mode Top Floating Style Bar

private final class StyleBarView: NSVisualEffectView {
  private var buttons: [FireworkPreset: NSButton] = [:]
  private let hintLabel = NSTextField(labelWithString: "")
  private var trackingArea: NSTrackingArea?
  var onSelect: ((FireworkPreset) -> Void)?
  var onHoverChanged: ((Bool) -> Void)?

  init(selected: FireworkPreset, hint: String) {
    super.init(frame: .zero)
    material = .hudWindow
    blendingMode = .withinWindow
    state = .active
    wantsLayer = true
    layer?.cornerRadius = 17
    layer?.masksToBounds = true
    layer?.borderWidth = 0.75
    layer?.borderColor = NSColor.white.withAlphaComponent(0.18).cgColor

    let stack = NSStackView()
    stack.orientation = .horizontal
    stack.alignment = .centerY
    stack.spacing = 4
    stack.translatesAutoresizingMaskIntoConstraints = false

    for (index, preset) in FireworkPreset.allCases.enumerated() {
      let btn = NSButton(title: preset.shortName, target: self, action: #selector(tapped(_:)))
      btn.tag = index
      btn.isBordered = false
      btn.refusesFirstResponder = true
      btn.font = .systemFont(ofSize: 12, weight: .medium)
      btn.wantsLayer = true
      btn.layer?.cornerRadius = 11
      btn.layer?.masksToBounds = true
      btn.setContentHuggingPriority(.required, for: .horizontal)
      btn.translatesAutoresizingMaskIntoConstraints = false
      NSLayoutConstraint.activate([
        btn.heightAnchor.constraint(equalToConstant: 24),
        btn.widthAnchor.constraint(greaterThanOrEqualToConstant: 42),
      ])
      buttons[preset] = btn
      stack.addArrangedSubview(btn)
    }

    let sep = NSBox()
    sep.boxType = .separator
    sep.translatesAutoresizingMaskIntoConstraints = false
    NSLayoutConstraint.activate([
      sep.widthAnchor.constraint(equalToConstant: 1),
      sep.heightAnchor.constraint(equalToConstant: 13),
    ])
    stack.addArrangedSubview(sep)
    stack.setCustomSpacing(8, after: sep)

    hintLabel.stringValue = hint
    hintLabel.font = .systemFont(ofSize: 11.5, weight: .regular)
    hintLabel.textColor = .white.withAlphaComponent(0.74)
    stack.addArrangedSubview(hintLabel)

    addSubview(stack)
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 10),
      stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -12),
      stack.topAnchor.constraint(equalTo: topAnchor, constant: 5),
      stack.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -5),
    ])

    update(selected: selected, hint: hint)
  }

  required init?(coder: NSCoder) { nil }

  // Swallow clicks on the bar itself so clicking between pills never fires a rocket behind it.
  override func mouseDown(with event: NSEvent) {}
  override func mouseUp(with event: NSEvent) {}

  override func updateTrackingAreas() {
    super.updateTrackingAreas()
    if let trackingArea { removeTrackingArea(trackingArea) }
    let area = NSTrackingArea(
      rect: bounds.insetBy(dx: -16, dy: -16),
      options: [.mouseEnteredAndExited, .activeAlways], owner: self, userInfo: nil)
    addTrackingArea(area)
    trackingArea = area
  }

  override func mouseEntered(with event: NSEvent) {
    onHoverChanged?(true)
  }

  override func mouseExited(with event: NSEvent) {
    onHoverChanged?(false)
  }

  @objc private func tapped(_ sender: NSButton) {
    let presets = FireworkPreset.allCases
    guard sender.tag >= 0 && sender.tag < presets.count else { return }
    onSelect?(presets[sender.tag])
  }

  func update(selected: FireworkPreset, hint: String) {
    hintLabel.stringValue = hint
    for (preset, btn) in buttons {
      let active = preset == selected
      let accent = preset.accentColor.nsColor.withAlphaComponent(0.34)
      btn.layer?.backgroundColor = active ? accent.cgColor : NSColor.clear.cgColor
      btn.attributedTitle = NSAttributedString(
        string: preset.shortName,
        attributes: [
          .font: NSFont.systemFont(ofSize: 12, weight: active ? .semibold : .medium),
          .foregroundColor: NSColor.white.withAlphaComponent(active ? 0.98 : 0.72),
        ])
    }
  }
}

// MARK: - Controller

@MainActor final class FireworksController {
  enum Mode { case idle, free, celebration, draining }

  private struct Surface {
    let window: FireworkOverlayWindow
    let view: FireworkSKView
    let scene: FireworkScene
    var bar: StyleBarView?
  }

  private(set) var mode: Mode = .idle
  private(set) var preset: FireworkPreset
  var isFreeMode: Bool { mode == .free }
  var activeWindowCount: Int { surfaces.count }
  var onPresetChanged: ((FireworkPreset) -> Void)?

  private var surfaces: [Surface] = []
  private let audio = FireworkAudio()
  private var previousApp: NSRunningApplication?
  private var scheduledWork: [DispatchWorkItem] = []
  private var barFadeWork: DispatchWorkItem?
  private var barHovered = false
  private var drainDeadlineWork: DispatchWorkItem?
  private var observers: [NSObjectProtocol] = []

  init(volume: Double, preset: FireworkPreset = .mixed) {
    self.preset = preset
    audio.volume = Float(volume)
  }

  func setVolume(_ volume: Double) {
    audio.volume = Float(volume)
    refreshStyleBar(reveal: false)
  }

  func setPreset(_ next: FireworkPreset, notify: Bool = false) {
    preset = next
    for surface in surfaces {
      surface.scene.activePreset = next
    }
    if notify { onPresetChanged?(next) }
    refreshStyleBar(reveal: true)
  }

  func enterFreeMode() {
    stopImmediately()
    let screens = NSScreen.screens
    guard !screens.isEmpty else { return }

    let front = NSWorkspace.shared.frontmostApplication
    previousApp = front?.bundleIdentifier == Bundle.main.bundleIdentifier ? nil : front

    mode = .free
    audio.muted = false
    barHovered = false
    let mouse = NSEvent.mouseLocation
    var primaryIndex = 0
    for (index, screen) in screens.enumerated() {
      if NSMouseInRect(mouse, screen.frame, false) { primaryIndex = index }
      surfaces.append(makeSurface(screen: screen, interactive: true))
    }

    attachStyleBar(to: &surfaces[primaryIndex])
    scheduleBarFade(after: 3.6)

    NSApp.activate(ignoringOtherApps: true)
    for (index, surface) in surfaces.enumerated() {
      if index == primaryIndex {
        surface.window.makeKeyAndOrderFront(nil)
        surface.window.makeFirstResponder(surface.view)
      } else {
        surface.window.orderFrontRegardless()
      }
    }
    // Register resign-active on the next tick so closing the popover cannot cancel entry.
    DispatchQueue.main.async { [weak self] in
      guard let self, self.mode == .free else { return }
      self.installFreeModeObservers()
    }
  }

  func exitFreeMode(restoreFocus: Bool = true) {
    guard mode == .free else { return }
    removeObservers()
    barFadeWork?.cancel()
    barFadeWork = nil
    barHovered = false

    for surface in surfaces {
      surface.view.interactive = false
      surface.scene.cancelCharge()
      surface.scene.hasPendingWork = false
      surface.window.allowsKey = false
      surface.window.ignoresMouseEvents = true
      if let bar = surface.bar {
        NSAnimationContext.runAnimationGroup { ctx in
          ctx.duration = 0.16
          bar.animator().alphaValue = 0
        }
      }
    }

    let appToRestore = restoreFocus ? previousApp : nil
    previousApp = nil

    if surfaces.allSatisfy({ !$0.scene.simulation.isActive }) {
      stopImmediately()
      appToRestore?.activate()
      return
    }

    // Return desktop control immediately while letting final embers fade out.
    mode = .draining
    appToRestore?.activate()
    let cap = DispatchWorkItem { [weak self] in self?.stopImmediately() }
    drainDeadlineWork = cap
    DispatchQueue.main.asyncAfter(deadline: .now() + 4.5, execute: cap)
  }

  /// Launches a non-intrusive click-through celebratory salvo on the active screen.
  /// Returns true when firework sound effects are audible (so callers can skip duplicate chimes).
  @discardableResult
  func playCelebration() -> Bool {
    if mode == .free {
      if let target = surfaces.first {
        scheduleSalvo(on: target.scene)
        return audio.isAudible
      }
    }

    stopImmediately()
    let mouse = NSEvent.mouseLocation
    let screen =
      NSScreen.screens.first(where: { NSMouseInRect(mouse, $0.frame, false) })
      ?? NSScreen.main ?? NSScreen.screens.first
    guard let screen else { return false }

    mode = .celebration
    audio.muted = false
    let surface = makeSurface(screen: screen, interactive: false)
    surfaces = [surface]
    scheduleSalvo(on: surface.scene)
    surface.window.orderFrontRegardless()
    return audio.isAudible
  }

  func stopImmediately() {
    removeObservers()
    previousApp = nil
    for item in scheduledWork { item.cancel() }
    scheduledWork.removeAll(keepingCapacity: false)
    barFadeWork?.cancel()
    barFadeWork = nil
    barHovered = false
    drainDeadlineWork?.cancel()
    drainDeadlineWork = nil

    for surface in surfaces {
      surface.scene.onIdle = nil
      surface.scene.onAudioCue = nil
      surface.scene.simulation.reset()
      surface.view.presentScene(nil)
      surface.window.orderOut(nil)
      surface.window.close()
    }
    surfaces.removeAll(keepingCapacity: false)
    audio.stop()
    mode = .idle
  }

  private func makeSurface(screen: NSScreen, interactive: Bool) -> Surface {
    let window = FireworkOverlayWindow(screen: screen, interactive: interactive)
    let view = FireworkSKView(frame: NSRect(origin: .zero, size: screen.frame.size))
    view.autoresizingMask = [.width, .height]
    view.allowsTransparency = true
    view.ignoresSiblingOrder = true
    view.preferredFramesPerSecond = 60
    view.interactive = interactive

    let scene = FireworkScene(size: screen.frame.size)
    scene.activePreset = preset
    scene.hasPendingWork = true
    scene.onAudioCue = { [weak self] cue in self?.audio.play(cue) }
    scene.onIdle = { [weak self] in self?.checkIdleTeardown() }

    view.onBeginCharge = { [weak scene] point in scene?.beginCharge(at: point) }
    view.onUpdateCharge = { [weak scene] point in scene?.updateCharge(to: point) }
    view.onReleaseCharge = { [weak scene] point in scene?.releaseCharge(at: point) }
    view.onBeginVolley = { [weak scene] in scene?.beginVolleyCharge() }
    view.onReleaseVolley = { [weak scene] in scene?.releaseVolleyCharge() }
    view.onEscape = { [weak self] in self?.exitFreeMode() }
    view.onToggleMute = { [weak self] in self?.toggleMute() }
    view.onSelectPreset = { [weak self] chosen in self?.setPreset(chosen, notify: true) }

    view.presentScene(scene)
    window.contentView = view
    return Surface(window: window, view: view, scene: scene, bar: nil)
  }

  private func attachStyleBar(to surface: inout Surface) {
    let bar = StyleBarView(selected: preset, hint: barHintText())
    bar.translatesAutoresizingMaskIntoConstraints = false
    bar.alphaValue = 0
    bar.onSelect = { [weak self] chosen in self?.setPreset(chosen, notify: true) }
    bar.onHoverChanged = { [weak self] hovering in
      guard let self, self.mode == .free else { return }
      self.barHovered = hovering
      if hovering {
        self.barFadeWork?.cancel()
        self.setBarAlpha(1.0, duration: 0.16)
      } else {
        self.scheduleBarFade(after: 1.8)
      }
    }
    surface.view.addSubview(bar)
    NSLayoutConstraint.activate([
      bar.centerXAnchor.constraint(equalTo: surface.view.centerXAnchor),
      bar.topAnchor.constraint(equalTo: surface.view.topAnchor, constant: 44),
    ])
    NSAnimationContext.runAnimationGroup { ctx in
      ctx.duration = 0.22
      bar.animator().alphaValue = 1
    }
    surface.bar = bar
  }

  private func barHintText() -> String {
    let soundState = audio.isAudible ? "M 静音" : "M 已静音"
    return "长按蓄力 · 空格齐射 · 1–9 样式 · \(soundState) · Esc 退出"
  }

  private func setBarAlpha(_ alpha: CGFloat, duration: TimeInterval) {
    for surface in surfaces {
      guard let bar = surface.bar else { continue }
      NSAnimationContext.runAnimationGroup { ctx in
        ctx.duration = duration
        bar.animator().alphaValue = alpha
      }
    }
  }

  private func scheduleBarFade(after delay: TimeInterval) {
    barFadeWork?.cancel()
    let work = DispatchWorkItem { [weak self] in
      guard let self, self.mode == .free, !self.barHovered else { return }
      self.setBarAlpha(0.16, duration: 0.55)
    }
    barFadeWork = work
    DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: work)
  }

  private func refreshStyleBar(reveal: Bool) {
    guard mode == .free else { return }
    let hint = barHintText()
    for surface in surfaces {
      surface.bar?.update(selected: preset, hint: hint)
    }
    if reveal {
      setBarAlpha(1.0, duration: 0.14)
      if !barHovered { scheduleBarFade(after: 2.2) }
    }
  }

  private func toggleMute() {
    guard mode == .free else { return }
    audio.muted.toggle()
    refreshStyleBar(reveal: true)
  }

  private func scheduleSalvo(on scene: FireworkScene) {
    scene.hasPendingWork = true
    let shots = FireworkSimulation.celebrationSalvo(for: preset)
    for (index, shot) in shots.enumerated() {
      let fire: () -> Void = { [weak self, weak scene] in
        guard let self, let scene, self.mode == .celebration || self.mode == .free else { return }
        let pt = CGPoint(x: scene.size.width * shot.nx, y: scene.size.height * shot.ny)
        scene.launch(
          at: pt, charge: shot.charge, style: shot.style, colors: (shot.primary, shot.secondary))
        if index == shots.count - 1 {
          scene.hasPendingWork = self.mode == .free
        }
      }
      if shot.delay <= 0 {
        fire()
      } else {
        let item = DispatchWorkItem(block: fire)
        scheduledWork.append(item)
        DispatchQueue.main.asyncAfter(deadline: .now() + shot.delay, execute: item)
      }
    }
  }

  private func checkIdleTeardown() {
    guard mode == .celebration || mode == .draining else { return }
    guard !surfaces.isEmpty,
      surfaces.allSatisfy({ !$0.scene.simulation.isActive && !$0.scene.hasPendingWork })
    else {
      return
    }
    stopImmediately()
  }

  private func installFreeModeObservers() {
    let center = NotificationCenter.default
    observers = [
      center.addObserver(
        forName: NSApplication.didResignActiveNotification, object: nil, queue: .main
      ) { [weak self] _ in
        MainActor.assumeIsolated { self?.exitFreeMode(restoreFocus: false) }
      },
      center.addObserver(
        forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
      ) { [weak self] _ in
        MainActor.assumeIsolated { self?.stopImmediately() }
      },
    ]
  }

  private func removeObservers() {
    let center = NotificationCenter.default
    for obs in observers { center.removeObserver(obs) }
    observers.removeAll(keepingCapacity: false)
  }
}

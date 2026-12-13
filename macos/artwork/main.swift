import AppKit

// Render at each required resolution so Finder gets the same monocle as the menu.
let set = CommandLine.arguments[1] + "/"
try FileManager.default.createDirectory(atPath: set, withIntermediateDirectories: true)
for base in [16, 32, 128, 256, 512] {
  for scale in [1, 2] {
    let n = base * scale
    let bitmap = NSBitmapImageRep(
      bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8, samplesPerPixel: 4,
      hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    let context = NSGraphicsContext.current!.cgContext
    context.scaleBy(x: Double(n) / 1024, y: Double(n) / 1024)
    let tile = NSBezierPath(
      roundedRect: NSRect(x: 94, y: 94, width: 836, height: 836), xRadius: 190, yRadius: 190)
    let shadow = NSShadow()
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.28)
    shadow.shadowBlurRadius = 20
    shadow.shadowOffset = NSSize(width: 0, height: -14)
    NSGraphicsContext.saveGraphicsState()
    shadow.set()
    tile.fill()
    NSGraphicsContext.restoreGraphicsState()
    let top = NSColor(srgbRed: 0.38, green: 0.48, blue: 0.76, alpha: 1)
    let bottom = NSColor(srgbRed: 0.13, green: 0.14, blue: 0.34, alpha: 1)
    NSGradient(starting: top, ending: bottom)!.draw(in: tile, angle: -90)
    Portrait.draw(nil, 0, size: 830).draw(in: NSRect(x: 97, y: 152, width: 830, height: 692))
    NSColor(srgbRed: 1, green: 0.82, blue: 0.49, alpha: 1).setFill()
    for (x, y, r) in [(734.0, 756.0, 60.0), (805, 694, 26), (241, 330, 31), (271, 708, 20)] {
      let path = NSBezierPath()
      for i in 0..<8 {
        let q = i % 2 == 0 ? r : 0.32 * r
        let angle = Double(i) * Double.pi / 4
        let p = NSPoint(x: x + q * cos(angle), y: y + q * sin(angle))
        if i == 0 { path.move(to: p) } else { path.line(to: p) }
      }
      path.close()
      path.fill()
    }
    NSGraphicsContext.restoreGraphicsState()
    let file = set + "icon_\(base)x\(base)" + (scale == 2 ? "@2x" : "") + ".png"
    try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: file))
  }
}

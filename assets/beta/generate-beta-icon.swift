// Beta icon generator. The macOS fallback has a quiet glass finish; other
// platforms keep the original blueprint artwork. The native macOS 26 icon is
// the layered SpaceVibe.icon asset, rendered by the system.
import AppKit
import CoreGraphics
import Foundation

let D: CGFloat = 1024
let SS: CGFloat = 2
let PX = Int(D * SS)

struct Palette {
  let top: UInt32
  let upperMid: UInt32
  let lowerMid: UInt32
  let bottom: UInt32
  let mark: UInt32
}

// Light: exact Xcode 26 stop colors.
let light = Palette(top: 0x0DBDFB, upperMid: 0x1FA8FC, lowerMid: 0x1473E8, bottom: 0x1868F8, mark: 0xFFFFFF)

func cg(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
  CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}

let markPaths: [String] = [
  "M 36 146 C 36 126 50 112 70 112 L 132 112 C 146 112 158 120 164 133 L 242 296 L 242 442 C 242 458 223 467 210 456 C 191 440 173 412 158 381 L 40 160 C 37 155 36 150 36 146 Z",
  "M 476 146 C 476 126 462 112 442 112 L 380 112 C 366 112 354 120 348 133 L 270 296 L 270 442 C 270 458 289 467 302 456 C 321 440 339 412 354 381 L 472 160 C 475 155 476 150 476 146 Z",
  "M 256 54 C 262 96 280 114 322 120 C 280 126 262 144 256 186 C 250 144 232 126 190 120 C 232 114 250 96 256 54 Z",
]

func parsePath(_ d: String) -> CGPath {
  let path = CGMutablePath()
  var nums: [CGFloat] = []
  var cmds: [(Character, [CGFloat])] = []
  var current = ""
  func flush() {
    if current.isEmpty { return }
    cmds.append((current.first!, nums))
    current = ""; nums = []
  }
  var token = ""
  func flushToken() {
    if !token.isEmpty { nums.append(CGFloat(Double(token) ?? 0)); token = "" }
  }
  for ch in d {
    if ch.isLetter { flushToken(); flush(); current = String(ch) }
    else if ch == "," || ch == " " { flushToken() }
    else { token.append(ch) }
  }
  flushToken(); flush()

  var last = CGPoint.zero
  var start = CGPoint.zero
  for (cmd, a) in cmds {
    switch cmd {
    case "M": last = CGPoint(x: a[0], y: a[1]); start = last; path.move(to: last)
    case "L": last = CGPoint(x: a[0], y: a[1]); path.addLine(to: last)
    case "H": last = CGPoint(x: a[0], y: last.y); path.addLine(to: last)
    case "V": last = CGPoint(x: last.x, y: a[0]); path.addLine(to: last)
    case "C":
      let c1 = CGPoint(x: a[0], y: a[1]); let c2 = CGPoint(x: a[2], y: a[3]); let to = CGPoint(x: a[4], y: a[5])
      path.addCurve(to: to, control1: c1, control2: c2); last = to
    case "Z": path.closeSubpath(); last = start
    default: break
    }
  }
  return path
}

let markPath: CGPath = {
  let p = CGMutablePath()
  for d in markPaths { p.addPath(parsePath(d)) }
  return p
}()

enum IconStyle { case blueprint, macGlass }

let markCenter = CGPoint(x: 235, y: 252)
func addMark(to ctx: CGContext, style: IconStyle) {
  // The macOS fallback matches the black icon's measured Y bounds (about
  // x=275...749, y=256...767); keep the v38 artwork unchanged elsewhere.
  let scaleX: CGFloat = style == .macGlass ? 1.01 : 1.00
  let scaleY: CGFloat = style == .macGlass ? 1.016 : 1.00
  let origin = style == .macGlass ? CGPoint(x: 277, y: 260) : CGPoint(x: 274, y: 280)
  var t = CGAffineTransform(translationX: origin.x + markCenter.x * (1 - scaleX), y: origin.y + markCenter.y * (1 - scaleY)).scaledBy(x: scaleX, y: scaleY)
  if let moved = markPath.copy(using: &t) { ctx.addPath(moved) }
}

func drawBlueprintGuides(to ctx: CGContext) {
  ctx.setLineWidth(3)
  ctx.setStrokeColor(cg(0xFFFFFF, 0.15))
  for step in 1...4 {
    let v = CGFloat(step) * D / 5
    ctx.move(to: CGPoint(x: v, y: 0)); ctx.addLine(to: CGPoint(x: v, y: D))
    ctx.move(to: CGPoint(x: 0, y: v)); ctx.addLine(to: CGPoint(x: D, y: v))
  }
  ctx.strokePath()
  ctx.setLineWidth(3.2)
  ctx.setStrokeColor(cg(0xFFFFFF, 0.22))
  ctx.strokeEllipse(in: CGRect(x: 512 - 385, y: 512 - 385, width: 770, height: 770))
  ctx.setLineWidth(3)
  ctx.setStrokeColor(cg(0xFFFFFF, 0.18))
  ctx.addPath(CGPath(roundedRect: CGRect(x: 72, y: 72, width: D - 144, height: D - 144), cornerWidth: 160, cornerHeight: 160, transform: nil))
  ctx.strokePath()
}

func drawIcon(_ p: Palette, name: String, style: IconStyle) {
  let cs = CGColorSpace(name: CGColorSpace.sRGB)!
  guard let ctx = CGContext(data: nil, width: PX, height: PX, bitsPerComponent: 8, bytesPerRow: 0,
                            space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { print("no ctx"); return }
  ctx.saveGState()
  ctx.translateBy(x: 0, y: CGFloat(PX))
  ctx.scaleBy(x: 1, y: -1)
  ctx.scaleBy(x: SS, y: SS)
  ctx.setShouldAntialias(true)
  ctx.clear(CGRect(x: 0, y: 0, width: D, height: D))

  // The fallback is a bitmap, so it needs the same inset geometry as the
  // native icon. Keep its outside pixels transparent for the Dock.
  let tile = CGPath(roundedRect: CGRect(x: 102, y: 102, width: 820, height: 820), cornerWidth: 193, cornerHeight: 193, transform: nil)
  if style == .macGlass {
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: 8), blur: 24, color: cg(0x061941, 0.34))
    ctx.addPath(tile)
    ctx.setFillColor(cg(0x0E62D9))
    ctx.fillPath()
    ctx.restoreGState()
  }
  ctx.addPath(tile)
  ctx.clip()

  // Tile gradient, clipped to the inset tile by the caller.
  if let g = CGGradient(colorsSpace: cs, colors: [cg(p.top), cg(p.upperMid), cg(p.lowerMid), cg(p.bottom)] as CFArray, locations: [0, 0.35, 0.7, 1]) {
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: D), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  }

  // Layered translucent depth bands (reference recipe): soft light masses under the linework.
  if let g = CGGradient(colorsSpace: cs, colors: [cg(0xFFFFFF, 0.06), cg(0xFFFFFF, 0)] as CFArray, locations: [0, 1]) {
    ctx.drawRadialGradient(g, startCenter: CGPoint(x: 250, y: 300), startRadius: 0, endCenter: CGPoint(x: 250, y: 300), endRadius: 400, options: [])
  }
  if let g = CGGradient(colorsSpace: cs, colors: [cg(0x7CC4FF, 0.16), cg(0x7CC4FF, 0)] as CFArray, locations: [0, 1]) {
    ctx.drawRadialGradient(g, startCenter: CGPoint(x: 210, y: 790), startRadius: 0, endCenter: CGPoint(x: 210, y: 790), endRadius: 470, options: [])
  }
  // Bottom-edge lift (Xcode brightens its last rows instead of crushing them).
  if let g = CGGradient(colorsSpace: cs, colors: [cg(0x37C8FF, 0.26), cg(0x37C8FF, 0)] as CFArray, locations: [0, 1]) {
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: D), end: CGPoint(x: 0, y: D - 140), options: [])
  }

  if style == .macGlass {
    // Match the black icon's soft top highlight and deep lower edge while
    // retaining Beta's blue hue and its original blueprint guides.
    if let g = CGGradient(colorsSpace: cs, colors: [cg(0xFFFFFF, 0.24), cg(0xFFFFFF, 0)] as CFArray, locations: [0, 1]) {
      ctx.drawRadialGradient(g, startCenter: CGPoint(x: 280, y: 180), startRadius: 0, endCenter: CGPoint(x: 280, y: 180), endRadius: 550, options: [])
    }
    if let g = CGGradient(colorsSpace: cs, colors: [cg(0x051B69, 0), cg(0x051B69, 0.22)] as CFArray, locations: [0, 1]) {
      ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 520), end: CGPoint(x: 0, y: 940), options: [])
    }
  }

  // Keep the original blueprint grid, circle, and inset guide on macOS too.
  drawBlueprintGuides(to: ctx)

  // Depth layer 3: glass rim on the tile edge
  // Directional glass rim: light from top-left, fading clockwise into a deep base.
  ctx.setLineWidth(3)
  ctx.setStrokeColor(cg(0xFFFFFF, 0.65))
  ctx.move(to: CGPoint(x: 0, y: 1.5)); ctx.addLine(to: CGPoint(x: D, y: 1.5)); ctx.strokePath()
  ctx.setStrokeColor(cg(0xFFFFFF, 0.32))
  ctx.move(to: CGPoint(x: 1.5, y: 0)); ctx.addLine(to: CGPoint(x: 1.5, y: D)); ctx.strokePath()
  ctx.setStrokeColor(cg(0xFFFFFF, 0.14))
  ctx.move(to: CGPoint(x: D - 1.5, y: 0)); ctx.addLine(to: CGPoint(x: D - 1.5, y: D)); ctx.strokePath()
  ctx.setStrokeColor(cg(0x06255C, 0.45))
  ctx.move(to: CGPoint(x: 0, y: D - 1.5)); ctx.addLine(to: CGPoint(x: D, y: D - 1.5)); ctx.strokePath()

  // Glass mark (App Store recipe): tight grounding shadow, icy vertical volume,
  // bright top catchlight. Reads white at dock size, glass up close.
  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 8, height: -18), blur: 44, color: cg(0x021233, 0.33))
  addMark(to: ctx, style: style)
  ctx.clip()
  let markTop = style == .macGlass ? 0xF8F8FA : 0xEFF7FF
  let markBottom = style == .macGlass ? 0xC7C7CB : 0xD5E9FF
  if let g = CGGradient(colorsSpace: cs, colors: [cg(UInt32(markTop)), cg(UInt32(markBottom))] as CFArray, locations: [0, 1]) {
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 260), end: CGPoint(x: 0, y: 805), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  }
  if let g = CGGradient(colorsSpace: cs, colors: [cg(0xFFFFFF, 1.0), cg(0xFFFFFF, 0)] as CFArray, locations: [0, 1]) {
    ctx.drawRadialGradient(g, startCenter: CGPoint(x: 400, y: 330), startRadius: 0, endCenter: CGPoint(x: 400, y: 330), endRadius: 480, options: [])
  }
  if let g = CGGradient(colorsSpace: cs, colors: [cg(0xFFFFFF, 0.55), cg(0xFFFFFF, 0)] as CFArray, locations: [0, 1]) {
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 260), end: CGPoint(x: 0, y: 380), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  }
  ctx.restoreGState()
  ctx.saveGState()
  addMark(to: ctx, style: style)
  ctx.clip()
  ctx.saveGState()
  ctx.clip(to: CGRect(x: 0, y: 0, width: D, height: 440))
  addMark(to: ctx, style: style)
  ctx.setStrokeColor(cg(0xFFFFFF, 1.0))
  ctx.setLineWidth(4)
  ctx.strokePath()
  ctx.restoreGState()
  addMark(to: ctx, style: style)
  ctx.setStrokeColor(cg(0xFFFFFF, 0.70))
  ctx.setLineWidth(8)
  ctx.strokePath()
  ctx.restoreGState()

  ctx.restoreGState()

  guard let image = ctx.makeImage() else { print("no image"); return }
  let rep = NSBitmapImageRep(cgImage: image)
  let scaled = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(D), pixelsHigh: Int(D),
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .deviceRGB, bitmapFormat: [], bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: scaled)
  let source = NSImage(size: NSSize(width: D, height: D))
  source.addRepresentation(rep)
  source.draw(in: NSRect(x: 0, y: 0, width: D, height: D), from: .zero, operation: .copy, fraction: 1)
  NSGraphicsContext.restoreGraphicsState()
  let png = scaled.representation(using: .png, properties: [:])!
  try! png.write(to: URL(fileURLWithPath: FileManager.default.currentDirectoryPath + "/\(name).png"))
  print("saved \(name).png")
}

func drawComposerBackground(_ p: Palette) {
  let cs = CGColorSpace(name: CGColorSpace.sRGB)!
  let ctx = CGContext(data: nil, width: PX, height: PX, bitsPerComponent: 8, bytesPerRow: 0,
                      space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.translateBy(x: 0, y: CGFloat(PX))
  ctx.scaleBy(x: SS, y: -SS)
  if let g = CGGradient(colorsSpace: cs, colors: [cg(p.top), cg(p.upperMid), cg(p.lowerMid), cg(p.bottom)] as CFArray, locations: [0, 0.35, 0.7, 1]) {
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: D), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
  }
  drawBlueprintGuides(to: ctx)
  let image = ctx.makeImage()!
  let rep = NSBitmapImageRep(cgImage: image)
  let scaled = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(D), pixelsHigh: Int(D),
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .deviceRGB, bitmapFormat: [], bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: scaled)
  let source = NSImage(size: NSSize(width: D, height: D))
  source.addRepresentation(rep)
  source.draw(in: NSRect(x: 0, y: 0, width: D, height: D), from: .zero, operation: .copy, fraction: 1)
  NSGraphicsContext.restoreGraphicsState()
  let png = scaled.representation(using: .png, properties: [:])!
  let output = URL(fileURLWithPath: FileManager.default.currentDirectoryPath + "/assets/beta/SpaceVibe.icon/Assets/background.png")
  try! png.write(to: output)
  print("saved \(output.path)")
}

drawIcon(light, name: "assets/beta/beta-macos-1024", style: .macGlass)
drawIcon(light, name: "assets/beta/beta-macos-legacy-1024", style: .macGlass)
drawIcon(light, name: "assets/beta/beta-universal-1024", style: .blueprint)
drawComposerBackground(light)

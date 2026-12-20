// Paint in the projected frame. The caller owns the joints, depth order and ball anchors.
// One unit is about 1/30 of a standing player's height.
type Point = [number, number]
type Fill = string | CanvasGradient
const ink = "#101c2e"
const skin = "#f5c5a3"
const shade = "rgba(10,25,50,0.24)"
const shine = "rgba(255,255,255,0.27)"

export function spriteKit(ctx: CanvasRenderingContext2D, unit: number, jersey: string, trim: string) {
  const matrix = ctx.getTransform()
  const pixels = unit * Math.hypot(matrix.a, matrix.b)
  const detail = pixels >= 1.65
  const edge = pixels < 1 ? 1 : 0.65

  function local([x, y]: Point, angle = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(unit, unit)
    ctx.rotate(angle)
    ctx.lineJoin = "round"
    ctx.lineCap = "round"
  }
  function finish(fill: Fill, outline = 0) {
    ctx.fillStyle = fill
    ctx.fill()
    if (outline) {
      ctx.lineWidth = outline
      ctx.strokeStyle = ink
      ctx.stroke()
    }
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: Fill, outline = 0) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    finish(fill, outline)
  }
  function line(x: number, y: number, a: number, b: number, color: string, width: number) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(a, b)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  // Use translucent overlays so arbitrary CSS team colours retain their hue.
  function volume(width: number) {
    const g = ctx.createLinearGradient(-width, 0, width, 0)
    g.addColorStop(0, shade)
    g.addColorStop(0.28, "rgba(255,255,255,0.13)")
    g.addColorStop(0.56, "rgba(255,255,255,0)")
    g.addColorStop(1, "rgba(10,25,50,0.35)")
    return g
  }
  function segment(a: Point, b: Point, r: number, end: number, fill: string, cuff?: string) {
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) / unit
    local(a, Math.atan2(-dx, dy))
    ctx.beginPath()
    ctx.arc(0, 0, r, Math.PI, 2 * Math.PI)
    ctx.arc(0, len, end, 0, Math.PI)
    ctx.closePath()
    finish(fill, edge)
    if (detail) finish(volume(r))
    if (cuff && len > 2) line(-end, len - 0.7, end, len - 0.7, cuff, 0.58)
    ctx.restore()
  }
  function leg(hip: Point, knee: Point, foot: Point, direction: number, pants: string, far = false) {
    segment(knee, foot, 1.64, 1.24, pants)
    segment(hip, knee, 2.04, 1.63, pants)
    if (far) {
      local(hip)
      line(0, 0, (knee[0] - hip[0]) / unit, (knee[1] - hip[1]) / unit, shade, 3)
      ctx.restore()
    }
    local(foot)
    if (direction < 0) ctx.scale(-1, 1)
    const toe = 1.45 + 1.9 * Math.abs(direction)
    ctx.beginPath()
    ctx.moveTo(-1.5, 0.8)
    ctx.quadraticCurveTo(-1.9, -2, 0.6, -1.5)
    ctx.lineTo(toe, -0.4)
    ctx.quadraticCurveTo(toe + 0.9, 1.25, toe - 0.2, 1.25)
    ctx.lineTo(-1.25, 1.25)
    ctx.closePath()
    finish("#213049", edge)
    line(-1, 0.8, toe - 0.2, 0.8, "#a8b7c7", 0.48)
    if (detail) {
      line(-0.3, -0.7, 0.7, -0.2, trim, 0.5)
      for (const x of [-0.8, toe - 0.6]) line(x, 1.4, x, 1.65, ink, 0.52)
    }
    ctx.restore()
  }
  function palm(at: Point, fist = false, glove = false) {
    local(at)
    const r = fist ? 1.48 : 1.18
    oval(0, 0, r, r * 1.06, glove ? "#27354a" : skin, edge)
    if (detail) {
      oval(-r * 0.75, -0.2, 0.54, 0.69, glove ? "#51627a" : "#e5a77e", 0.24)
      line(0, 0.2, r * 0.7, 0.2, shade, 0.26)
    }
    ctx.restore()
  }
  function arm(shoulder: Point, elbow: Point, hand: Point, long = false) {
    segment(elbow, hand, long ? 1.5 : 1.27, 1.02, long ? jersey : skin, long ? trim : undefined)
    segment(shoulder, elbow, 1.94, 1.5, jersey, long ? undefined : trim)
  }
  function torso(hip: Point, neck: Point, front: number, umpire = false) {
    const dx = neck[0] - hip[0], dy = neck[1] - hip[1]
    const h = Math.hypot(dx, dy) / unit
    // Elliptical chest and waist retain their thickness even in profile.
    const chest = Math.hypot(3.3, 3.5 * front) + (umpire ? 0.25 : 0)
    const waist = Math.hypot(2.58, 2.61 * front)
    local(hip, Math.atan2(dx, -dy))
    ctx.beginPath()
    ctx.moveTo(-waist, 0.45)
    ctx.bezierCurveTo(-waist, -h * 0.45, -chest - 1, -h * 0.8, -chest + 0.45, -h)
    ctx.quadraticCurveTo(0, -h - 2.6, chest - 0.45, -h)
    ctx.bezierCurveTo(chest + 1, -h * 0.8, waist, -h * 0.45, waist, 0.45)
    ctx.quadraticCurveTo(0, 1.6, -waist, 0.45)
    ctx.closePath()
    finish(jersey, edge)
    finish(volume(chest))
    if (front > 0.55 && detail) line(0, -h + 0.5, 0, -1, trim, 0.43)
    if (umpire) {
      line(-2, -h, 0, -h + 1.1, "#a8b7c7", 0.6)
      line(0, -h + 1.1, 2, -h, "#a8b7c7", 0.6)
      line(-waist, -0.1, waist, -0.1, ink, 1.4)
    } else {
      line(-waist, 0.1, waist, 0.1, ink, 1.5)
      line(-waist, -0.15, waist, -0.15, trim, 0.9)
    }
    if (detail) line(-0.65, 0, 0.65, 0, "#e1e6ef", 0.72)
    ctx.restore()
  }
  function head(at: Point, side: number, front: number, type: "helmet" | "cap" | "mask" | "umpire", cap: string) {
    local(at)
    if (side < 0) ctx.scale(-1, 1)
    const turn = Math.abs(side)
    const back = Math.max(0, -front)
    const helmet = type === "helmet"
    const radius = helmet || type === "mask" ? 4.1 : 3.86
    oval(0, 0.4, 3.38, 3.5, skin, edge)
    if (back > 0.25) oval(-turn, 0.45, 3.25, 2.94, "#493127")
    if (detail && front > -0.3) {
      for (const k of [-1, 1]) {
        if (turn > 0.72 && k === 1) continue
        oval(2.25 * turn + k * 1.36 * (1 - turn), 0.79, 0.35, 0.51, ink)
      }
      if (turn > 0.55) oval(-0.96, 1, 0.7, 0.86, "#e6a67d")
    }
    const rim = -0.5 + back * (helmet ? 2.65 : 1.75)
    ctx.beginPath()
    ctx.moveTo(-radius, rim)
    ctx.bezierCurveTo(-radius, -5.7, radius, -5.7, radius, rim)
    ctx.quadraticCurveTo(0, rim - 0.48, -radius, rim)
    finish(cap, edge)
    finish(volume(radius))
    if (front > -0.48 && type !== "mask") {
      const start = turn * 2.5
      const end = 3.38 + turn * 2.35
      line(start - 3.35 * (1 - turn), rim, end, rim + 0.23, ink, 1.24)
      line(start - 3.35 * (1 - turn), rim - 0.22, end, rim, cap, 0.67)
    }
    if (detail) {
      line(-1.9, -2.94, -0.54, -3.25, shine, 0.56)
      if (front > 0.25) line(2 * turn, -2.5, 2 * turn, -1.6, trim, 1.05)
    }
    if (helmet) {
      const ear = -2.92 + 2.2 * turn
      oval(ear, 0.69, 1.06, 1.69, cap, 0.44)
      if (detail) oval(ear, 0.7, 0.39, 0.53, ink)
    }
    if (type === "mask") {
      for (const k of [-1, 1]) oval(3.25 * k, 0.95, 0.93, 1.92, cap, edge)
      oval(0, -0.15, 3.42, 3.42, cap, 0.42)
      line(-2.65, -0.15, 2.65, -0.15, trim, 0.64)
      line(0, -2.7, 0, 2.62, shade, 0.82)
    }
    ctx.restore()
  }
  function mitt(at: Point, tilt: number, catcher = false, closed = false) {
    local(at, tilt)
    oval(0, 0, catcher ? 4.15 : 3.45, 3.92, "#a65a2e", edge)
    oval(0, 0.22, 2.43, 2.72, closed ? "#452313" : "#733c22")
    oval(2.68, 1.18, 1.23, 2.19, "#bb7038", 0.48)
    if (detail) {
      for (const x of [-1.75, -0.5, 0.75]) line(x, -2.95, x + 0.25, -2.3, "#f1b667", 0.4)
    }
    ctx.restore()
  }
  function collar(neck: Point, head: Point) {
    segment(neck, head, 1.85, 1.5, skin)
  }
  return { leg, arm, palm, torso, head, mitt, collar }
}

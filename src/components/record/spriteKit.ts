// Projected joints stay in the caller's coordinates. Match the flat shapes of
// the pitcher and batter at roughly one third of their drawing scale.
type Point = [number, number]
/** Used where the player is not known (umpires, and the record pages). */
export const SKIN = "#f5c5a3"
const shade = "rgba(15,23,42,0.16)"

export function spriteKit(ctx: CanvasRenderingContext2D, unit: number, jersey: string, trim: string, skin = SKIN,
  /** Fielders are drawn like the pitcher and batter: sturdier, with the front and back of the uniform */
  detail = false) {
  const bulk = detail ? 1.14 : 1
  function local([x, y]: Point, angle = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(unit, unit)
    ctx.rotate(angle)
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: string) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function line(points: Point[], color: string, width: number) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineCap = ctx.lineJoin = "round"
    ctx.lineWidth = width * unit
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const p of points.slice(1)) ctx.lineTo(...p)
    ctx.stroke()
    ctx.restore()
  }
  function leg(hip: Point, knee: Point, foot: Point, direction: number, pants: string, far: boolean) {
    const joints = [hip, knee, foot]
    line(joints, pants, 3.45 * bulk)
    if (far) line(joints, shade, 3.45 * bulk)
    local(foot)
    oval(0.62 * direction, 0.5, 2.16 + 0.58 * Math.abs(direction), 1.48, "#111827")
    ctx.restore()
  }
  function palm(at: Point, fist = false) {
    local(at)
    const r = fist ? 1.65 : 1.45
    oval(0, 0, r, r, skin)
    ctx.restore()
  }
  function arm(shoulder: Point, elbow: Point, hand: Point, long = false) {
    // A soft overlap shadow separates sleeves from a jersey of the same colour.
    line([shoulder, elbow], shade, 3.94 * bulk)
    line([shoulder, elbow], jersey, 3.45 * bulk)
    line([elbow, hand], long ? jersey : skin, (long ? 3.05 : 2.45) * bulk)
  }
  function torso(hip: Point, neck: Point, front: number, umpire = false, facing = 0) {
    const dx = neck[0] - hip[0], dy = neck[1] - hip[1]
    const h = Math.hypot(dx, dy) / unit
    const chest = Math.hypot(3.12, 3.65 * front) * bulk
    const waist = Math.hypot(2.6, 2.8 * front) * bulk
    local(hip, Math.atan2(dx, -dy))
    ctx.fillStyle = jersey
    ctx.beginPath()
    ctx.moveTo(-waist, 0)
    ctx.bezierCurveTo(-waist, -h * 0.4, -chest, -h * 0.7, -chest, -h + 0.6)
    ctx.quadraticCurveTo(-chest, -h - 1.55, 0, -h - 1.55)
    ctx.quadraticCurveTo(chest, -h - 1.55, chest, -h + 0.6)
    ctx.bezierCurveTo(chest, -h * 0.7, waist, -h * 0.4, waist, 0)
    ctx.quadraticCurveTo(0, 2, -waist, 0)
    ctx.fill()
    ctx.fillStyle = trim
    if (detail) {
      // The button line sits toward the side he is turned to; from behind it is his number
      if (front > 0.2) ctx.fillRect(chest * 0.4 * facing - 0.45, -h - 1.2, 0.9, h + 1.2)
      else if (front < -0.2) for (const dx of [-2, 0.5]) ctx.fillRect(dx, -h * 0.75, 1.5, 4.2)
      ctx.fillRect(-waist, -1, 2 * waist, 1.8)
    } else {
      if (front > 0.55 && !umpire) ctx.fillRect(-0.36, -h, 0.72, h)
      ctx.fillRect(-waist, -0.7, 2 * waist, 1.4)
    }
    ctx.restore()
  }
  function head(at: Point, side: number, front: number, type: "helmet" | "cap" | "mask" | "umpire", cap: string) {
    local(at)
    if (detail) ctx.scale(1.14, 1.14)
    if (side < 0) ctx.scale(-1, 1)
    const turn = Math.abs(side)
    const back = Math.max(0, -front)
    oval(0, 0, 3.68, 3.96, skin)
    if (type === "mask") {
      oval(0, -0.55, 4.35, 4.35, cap)
      ctx.fillStyle = trim
      ctx.fillRect(-3.85, -0.5, 7.7, 0.92)
    } else if (type === "umpire") {
      oval(0, -0.95, 4.04, 4.02, cap)
    } else if (type === "helmet") {
      oval(-0.35 * turn, -1.28 + back * 0.66, 4.18, 3.34 + back * 0.95, cap)
      if (front > -0.5) oval(3.05 * turn, -0.68, 3.7 - 1.68 * turn, 0.85, cap)
      if (turn > 0.45) oval(-0.4 * turn, 0.35, 1.05, 1.32, cap)
    } else if (detail && front < -0.2) {
      // From behind: the crown of the cap over a head of hair
      oval(0, 0.1, 3.68, 3.3, "#3b2414")
      ctx.fillStyle = cap
      ctx.beginPath()
      ctx.roundRect(-4.05, -4.6, 8.1, 4.7, [4, 4, 1.2, 1.2])
      ctx.fill()
    } else {
      if (turn > 0.5) {
        oval(-2.7, -0.55, 1.02, 2.45, "#3b2414")
        oval(-1.81, 0.36, 0.68, 1.04, skin)
        oval(-1.81, 0.36, 0.68, 1.04, shade)
      }
      ctx.fillStyle = cap
      ctx.beginPath()
      ctx.roundRect(-4.15, -4.72, 8.3, 3.52 + 3.9 * back, [3.1, 3.1, 0.65, 0.65])
      ctx.fill()
      if (front > -0.5) {
        ctx.beginPath()
        ctx.roundRect(-3.5 + 4.5 * turn, -2, 7 - 2.3 * turn, 1.35, 0.65)
        ctx.fill()
        if (front > (detail ? 0 : 0.25)) {
          ctx.fillStyle = trim
          ctx.fillRect(-1.25 + turn * 2.8, -4.05, 2.5 - turn, 1.55)
        }
      }
    }
    ctx.restore()
  }
  function mitt(at: Point, tilt: number, catcher = false, closed = false) {
    local(at, tilt)
    if (detail) ctx.scale(1.12, 1.12)
    oval(0, 0, catcher ? 4.15 : 3.15, catcher ? 4.45 : 3.55, "#6b4226")
    oval(-0.28, 0.1, closed ? 1.45 : 2.08, 2.55, "#50301c")
    oval(2, 0.78, 1.3, 2.04, "#875332")
    ctx.restore()
  }
  function collar(neck: Point, head: Point) {
    line([neck, head], skin, 3.15)
  }
  return { leg, arm, palm, torso, head, mitt, collar }
}

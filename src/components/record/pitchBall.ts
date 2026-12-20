import type { PitchDot, SwingInfo } from "./StrikeZoneView"

type Point = { x: number; y: number }
type Ball = Point & { r: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (t: number) => Math.max(0, Math.min(1, t))

// Approximate 6 ft of extension and 5% average speed loss. Leave time for
// recovery even on exceptionally slow pitches or malformed replay data.
export function flightMs(velo = 90) {
  return Math.round(1000 * 54.5 / (Math.max(68, Math.min(110, velo || 90)) * 5280 / 3600 * 0.95))
}

// Axis tilt, gyro component and apparent turns/sec. Slow the visible seams
// down for 30 fps highlights; exported pitches have no measured spin axis.
const spin: Record<string, [number, number, number]> = {
  fastball: [0.15, 0.08, -5.7], cutter: [-0.42, 0.4, -5.2],
  slider: [-0.7, 0.92, 4.6], curveball: [-0.27, 0.1, 5.8],
  changeup: [0.53, 0.24, -3.7], sinker: [0.84, 0.16, -4.5],
  splitter: [0.22, 0.36, 2.6],
}

function paint(ctx: CanvasRenderingContext2D, ball: Ball, dot: PitchDot, hand: number, ms: number) {
  const { x, y, r } = ball
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, 2 * Math.PI)
  const shade = ctx.createRadialGradient(-0.32 * r, -0.42 * r, 0, -0.18 * r, -0.22 * r, 1.22 * r)
  shade.addColorStop(0, "#ffffff")
  shade.addColorStop(0.62, "#fffdf4")
  shade.addColorStop(1, "#afbac9")
  ctx.fillStyle = shade
  ctx.fill()
  ctx.strokeStyle = "#10182980"
  ctx.lineWidth = Math.max(0.7, r * 0.09)
  ctx.stroke()
  if (r >= 2.4) {
    const [tilt, gyro, rate] = spin[dot.pitchType.toLowerCase()] ?? spin.fastball
    const phase = ms * 0.002 * Math.PI * rate * ((dot.velo || 90) / 90)
    ctx.clip()
    ctx.scale(hand, 1)
    ctx.rotate(tilt + phase * gyro)
    // Project a curved seam on the front hemisphere. The far side is hidden.
    ctx.globalAlpha *= clamp((r - 2.4) / 3) * (dot.pitchType === "fastball" ? 0.58 : 0.85)
    ctx.strokeStyle = "#b32d38"
    ctx.lineWidth = Math.max(0.75, r * 0.115)
    ctx.beginPath()
    for (const side of [-1, 1]) {
      let visible = false
      for (let i = 0; i <= 40; i++) {
        const angle = Math.PI * i / 20
        const a = angle + phase * (1 - gyro)
        const u = side * (0.54 - 0.26 * Math.cos(2 * angle))
        const v = Math.sqrt(1 - u * u)
        if (Math.cos(a) >= 0) {
          const sy = r * v * Math.sin(a)
          if (visible) ctx.lineTo(r * u, sy)
          else ctx.moveTo(r * u, sy)
        }
        visible = Math.cos(a) >= 0
      }
    }
    ctx.stroke()
  }
  ctx.restore()
}

export function pitchPosition(dot: PitchDot, from: Point, plate: Point, zone: {w: number; h: number},
  scale: number, t: number): Ball {
  // Constant deceleration in world space, then one perspective projection
  // for both the path and the diameter. The hand radius is 4.5 sprite units.
  const s = t + 0.05 * t * (1 - t)
  const near = 1 / (4 - 3 * s)
  const across = s * near
  const kind = dot.pitchType.toLowerCase()
  const late = kind === "splitter" ? 2 : kind === "slider" || kind === "cutter" ? 1.5 : 1
  const bend = s * (1 - s ** late)
  // Displacement relative to the release-to-plate chord, in feet.
  const gravity = 16.087 * (flightMs(dot.velo) / 1000) ** 2 * t * (1 - t)
  // The engine signs movementX by throwing hand in catcher coordinates.
  // Only the endpoint uses the existing batter-side zone mapping.
  const dx = -(dot.mx ?? 0) / 12 * bend
  const dz = gravity - (dot.mz ?? 0) / 12 * bend
  return {
    x: mix(from.x, plate.x, across) + dx * zone.w / 1.66 * near,
    y: mix(from.y, plate.y, across) - dz * zone.h / 2 * near,
    r: 4.5 * 0.34 * scale * (4 * near),
  }
}

const BLOCK_MS = 115

export function receiveDelay(dot: PitchDot, swing: SwingInfo | null) {
  if (swing && swing.detail !== "MISS") return 0
  return dot.pz < 0.65 ? BLOCK_MS : 68
}

type PitchView = {
  from: Point
  plate: Point
  mitt: Point
  zone: { w: number; h: number }
  hand: number
  scale: number
  w: number
  h: number
  foulDirection: number
}

// The catcher returns a caught pitch to the pitcher. Times are in normal-speed ms after the
// ball crossed the plate. There is none after a swing that made contact, a ball in the dirt,
// or a wild pitch / passed ball.
export const RETURN_MS = 620
const RETURN_GAP_MS = 90
const TRANSFER_MS = 60

function returns(dot: PitchDot, swing: SwingInfo | null) {
  return !(swing && swing.detail !== "MISS") && !dot.escape && dot.pz >= 0.65
}

// The motion runs from the catch to the end of the throw; the ball leaves the hand 40% of the way in.
const POSE_MS = RETURN_MS + RETURN_GAP_MS
const releaseAt = (dot: PitchDot, swing: SwingInfo | null) => receiveDelay(dot, swing) + 20 + 0.4 * POSE_MS

/** Progress (0..1) of the catcher's throwing motion, or 0 when there is no return throw. */
export function returnPose(dot: PitchDot, swing: SwingInfo | null, ms: number) {
  if (!returns(dot, swing)) return 0
  return clamp((ms - receiveDelay(dot, swing) - 20) / POSE_MS)
}

const smoothstep = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

// After the catch the ball sits in the mitt, moves to the bare hand, and is thrown from there.
export function drawReturnThrow(ctx: CanvasRenderingContext2D, dot: PitchDot, swing: SwingInfo | null,
  ms: number, view: { from: Point; mitt: Point; hand: Point; scale: number; side: number }) {
  if (!returns(dot, swing)) return
  const { from, mitt, hand, scale, side } = view
  const caught = receiveDelay(dot, swing)
  const release = releaseAt(dot, swing)
  const inHand = 5.2 * scale
  if (ms < caught || ms >= release + RETURN_MS) return

  if (ms < release) {
    // In the mitt, then across to the throwing hand while it cocks.
    const move = smoothstep((ms - caught - RETURN_GAP_MS * 0.4) / TRANSFER_MS)
    paint(ctx, { x: mix(mitt.x, hand.x, move), y: mix(mitt.y, hand.y, move), r: inHand }, dot, side, ms)
    return
  }
  // A slow, high lob back to the pitcher's glove.
  const t = (ms - release) / RETURN_MS
  const e = t * (2 - t) * 0.35 + t * 0.65 // nearly even speed, a touch quicker off the hand
  const ball = {
    x: mix(hand.x, from.x, e),
    y: mix(hand.y, from.y + 8 * scale, e) - 46 * scale * 4 * t * (1 - t),
    r: mix(inHand, 1.6 * scale, e),
  }
  paint(ctx, ball, dot, side, ms)
}

export function drawPitchBall(ctx: CanvasRenderingContext2D, dot: PitchDot, swing: SwingInfo | null,
  ms: number, view: PitchView) {
  const { from, plate, mitt, zone, hand, scale, w, h, foulDirection } = view
  const duration = flightMs(dot.velo)
  const elapsed = duration + ms
  if (elapsed < 0) return
  const position = (t: number) => pitchPosition(dot, from, plate, zone, scale, t)
  if (ms < 0) {
    const ball = position(elapsed / duration)
    const prev = position(Math.max(0, elapsed - 8) / duration)
    ctx.save()
    const trail = ctx.createLinearGradient(prev.x, prev.y, ball.x, ball.y)
    trail.addColorStop(0, "#ffffff00")
    trail.addColorStop(1, "#ffffff60")
    ctx.strokeStyle = trail
    ctx.lineWidth = ball.r * 1.4
    ctx.beginPath()
    ctx.moveTo(prev.x, prev.y)
    ctx.lineTo(ball.x, ball.y)
    ctx.stroke()
    ctx.restore()
    paint(ctx, ball, dot, hand, elapsed)
    return
  }

  const ball = position(1)
  const delay = receiveDelay(dot, swing)
  if (swing && !delay) {
    const foul = swing.detail === "FOUL"
    // Keep the contact point readable on the first 30 fps frame, matching
    // the barrel's ease out of CONTACT_AT. No separate animation clock.
    const length = foul ? 480 : 325
    const t = Math.max(0, ms - 24) / (length - 24)
    if (t >= 1) return
    const travel = t * (2 - t)
    const launch = (swing.la ?? 12) * Math.PI / 180
    const speed = (swing.ev ?? 85) / 90
    const spray = (swing.sa ?? 0) * Math.PI / 180
    ball.x += w * travel * (foul ? foulDirection * 0.64 : Math.sin(spray) * speed * 0.5)
    ball.y += h * (0.17 * t * t - travel * (foul ? 0.36 + 0.12 * dot.pz : (0.32 + Math.sin(launch) * 0.55) * speed))
    ball.r *= foul ? 1 + t : 1 - 0.85 * travel
    ctx.save()
    ctx.globalAlpha *= clamp((1 - t) * 4)
    paint(ctx, ball, dot, hand, elapsed)
    ctx.restore()
    return
  }

  const wild = dot.escape === "wild_pitch"
  const low = delay === BLOCK_MS
  const side = Math.sign(plate.x - w / 2) || hand
  const t = clamp(ms / delay)
  const ground = h - ball.r * 1.15
  ball.x = mix(plate.x, wild ? plate.x + side * 23 * scale : mitt.x, t)
  ball.y = low && t < 0.35
    ? mix(plate.y, ground, t / 0.35)
    : mix(low ? ground : plate.y, wild ? plate.y - (low ? 12 : 0) * scale : mitt.y,
      low ? (t - 0.35) / 0.65 : t)
  ball.r *= 1 + 0.14 * t
  if (t === 1) {
    if (!dot.escape && !low) return
    const u = (ms - delay) / (dot.escape ? 245 : 185)
    if (u >= 1) return
    ball.x += side * u * (dot.escape ? 64 : 5) * scale
    ball.y = mix(ball.y, dot.escape ? h + 2 * ball.r : ground, u * u)
    ball.r *= 1 + u * 0.35
    ctx.save()
    ctx.globalAlpha *= clamp((1 - u) * 4)
    paint(ctx, ball, dot, hand, elapsed)
    ctx.restore()
    return
  }
  paint(ctx, ball, dot, hand, elapsed)
}

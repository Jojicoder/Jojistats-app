import { flightSample } from "../../sim/pitchFlight.ts"
import { RETURN_RELEASE, TRANSFER } from "./catcherSprite.ts"
import type { PitchDot, SwingInfo } from "./StrikeZoneView"

type Point = { x: number; y: number }
type Ball = Point & { r: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (t: number) => Math.max(0, Math.min(1, t))

// Approximate 6 ft of extension and 5% average speed loss. Leave time for
// recovery even on exceptionally slow pitches or malformed replay data.
function physicalFlightMs(velo = 90) {
  return Math.round(1000 * 54.5 / (Math.max(68, Math.min(110, velo || 90)) * 5280 / 3600 * 0.95))
}

/** How much a pitch other than a fastball passes for one, by speed: none at 84 mph, fully at 90. */
function hardness(velo = 90, kind = "") {
  return kind === "fastball" || kind === "knuckleball" ? 0 : clamp((velo - 84) / 6)
}

// Time on screen. Real flight times differ by only a sixth between a fastball and a curve, too
// little to see once the breaking balls also move further, so the difference is widened.
export function flightMs(velo = 90, pitchType = "") {
  const speed = Math.max(68, Math.min(110, velo || 90))
  // A four-seamer gets a further push: it should be plainly the quickest thing thrown.
  // A hard cutter, sinker or slider gets most of the same, by its speed.
  const kind = pitchType.toLowerCase()
  const push = kind === "fastball" ? 0.84 : 1 - 0.14 * hardness(velo, kind)
  return Math.round(Math.min(600, 385 * (93 / speed) ** 2.5 * push))
}

// Axis tilt, gyro component and apparent turns/sec. Slow the visible seams
// down for 30 fps highlights. This table only applies to older exports.
const spin: Record<string, [number, number, number]> = {
  fastball: [0.15, 0.08, -5.7], cutter: [-0.42, 0.4, -5.2],
  slider: [-0.7, 0.92, 4.6], curveball: [-0.27, 0.1, 5.8],
  changeup: [0.53, 0.24, -3.7], sinker: [0.84, 0.16, -4.5],
  splitter: [0.22, 0.36, 2.6], forkball: [0.18, 0.4, 1.2],
  knuckleball: [0.4, 0.8, 0.45], "knuckle curve": [-0.3, 0.12, 6.2], screwball: [0.79, 0.15, 5],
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
    const f = dot.flight
    const legacy = spin[dot.pitchType.toLowerCase()] ?? spin.fastball
    const tilt = f ? Math.atan2(-f.axis[2], f.axis[0]) : legacy[0]
    const gyro = f ? Math.abs(f.axis[1]) : legacy[1]
    // Slow seam rotation for readability at broadcast frame rates.
    const turns = f ? f.rpm / 60 / 7 : legacy[2] * ((dot.velo || 90) / 90)
    const phase = ms * 0.002 * Math.PI * turns
    ctx.clip()
    ctx.scale(f ? 1 : hand, 1)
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

// How each pitch is shown. The recorded movement is only inches, too little to see from the
// plate, so it is enlarged. `late`: the higher, the closer to the batter it breaks. `side`: the
// enlargement. `sink`: extra late drop, in feet.
const LOOK: Record<string, { late: number; side: number; sink: number }> = {
  fastball: { late: 1, side: 1, sink: 0 },
  cutter: { late: 2.2, side: 2.2, sink: 0 },
  sinker: { late: 2, side: 1.3, sink: 0.5 },
  slider: { late: 1.6, side: 2.4, sink: 0 },
  curveball: { late: 1, side: 3.6, sink: 0 },
  changeup: { late: 2.2, side: 0.9, sink: 2.5 },
  splitter: { late: 2.5, side: 0.8, sink: 2.2 },
  forkball: { late: 3, side: 0.8, sink: 3.6 },
  knuckleball: { late: 1, side: 1.2, sink: 0 },
  "knuckle curve": { late: 1.7, side: 3, sink: 0.8 },
  screwball: { late: 1.3, side: 2.8, sink: 0 },
}

export function pitchPosition(dot: PitchDot, from: Point, plate: Point, zone: {w: number; h: number},
  scale: number, t: number): Ball {
  // Constant deceleration in world space, then one perspective projection
  // for both the path and the diameter. The hand radius is 4.5 sprite units.
  // With an engine trajectory, depth and break come from its samples; the enlargement and the
  // time on screen are still ours, because the real differences are too small to see.
  const a = dot.flight?.xyz
  const point = dot.flight && flightSample(dot.flight, t)
  const s = a && point ? 1 - point.dist / (a[1] / 1000) : t + 0.05 * t * (1 - t)
  const kind = dot.pitchType.toLowerCase()
  const curve = kind === "curveball" || kind === "knuckle curve"
  const perspective = 1 / (4 - 3 * s)
  // The same perspective for every pitch: the ball swells and rushes in over the last stretch.
  const across = s * perspective
  const near = perspective
  const look = LOOK[kind] ?? LOOK.fastball
  const shape = dot.shape
  const bend = s * (1 - s ** (look.late * (shape?.late ?? 1)))
  // Displacement relative to the release-to-plate chord, in feet.
  const gravity = 16.087 * (physicalFlightMs(dot.velo) / 1000) ** 2 * t * (1 - t)
  // The engine signs movementX by throwing hand in catcher coordinates.
  // Only the endpoint uses the existing batter-side zone mapping.
  // Give the curve an early crest before the break. Preserve vertical
  // curves when mx is zero and the recorded direction on sweeping curves.
  const arch = curve ? (shape?.arc ?? 1) * s * (1 - s) ** 2 * (0.7 + 0.3 * clamp(-(dot.mz ?? 0) / 16)) : 0
  // A sinking pitch comes in looking like a fastball and drops away late: it rides a little above
  // the straight line near the plate, then falls onto its spot.
  const sink = look.sink * (shape?.sink ?? 1) * s ** 3 * (1 - s)
  // A knuckleball has no spin to steer it, so it flutters on the way in. The recorded break
  // picks where in the flutter each pitch starts, and it still ends on its recorded spot.
  const flutter = kind === "knuckleball" ? Math.sin(Math.PI * s) : 0
  const wobble = (turns: number, seed: number) => flutter * Math.sin(2 * Math.PI * turns * (shape?.flutter ?? 1) * s + seed)
  // Break away from the straight release-to-plate line, in feet. The engine's height includes
  // the fall over its real flight time, which is taken out so that only the spin's share is left.
  let breakX = -(dot.mx ?? 0) / 12 * bend
  let breakZ = -(dot.mz ?? 0) / 12 * bend
  if (dot.flight && a && point) {
    // The engine breaks evenly all the way; gather the sideways share toward the batter.
    const gather = s < 1 ? (1 - s ** (look.late * (shape?.late ?? 1))) / (1 - s) : 0
    breakX = (point.x - mix(a[0], a[a.length - 3], s) / 1000) * gather
    breakZ = point.z - mix(a[2], a[a.length - 1], s) / 1000 - 16.087 * (dot.flight.ms / 1000) ** 2 * t * (1 - t)
  }
  // A knuckleball's flutter is the point of it, so an engine trajectory is shown as simulated:
  // nothing enlarged and nothing added. The wobble below is only for older games.
  const asFlown = kind === "knuckleball" && a && point
  const dx = asFlown ? point.x - mix(a[0], a[a.length - 3], s) / 1000 : breakX * look.side * (shape?.side ?? 1) + 0.4 * wobble(2.2, dot.mz ?? 0)
  const dz = asFlown ? point.z - mix(a[2], a[a.length - 1], s) / 1000 : gravity + breakZ * (shape?.vertical ?? 1) + sink + 0.25 * wobble(1.7, dot.mx ?? 0)
  // The harder it is thrown, the longer it holds the fastball's line before it moves.
  const straight = 1 - 0.4 * hardness(dot.velo, kind) * (1 - s ** 3)
  return {
    x: mix(from.x, plate.x, across) + dx * straight * zone.w / 1.66 * near,
    y: mix(from.y, plate.y, across) - dz * straight * zone.h / 2 * near - arch * zone.h,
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
  /** Screen height of the ground at the plate and at the mound, which set the perspective. */
  ground: { plate: number; mound: number }
}

// A batted ball seen from behind the plate, for the moment before the field view takes over.
const HIT_MS = 400
const CAMERA_FT = 20.2 // behind the plate: the mound then looks a quarter of the size, as for the pitch
const HEIGHT_SCALE = 0.55 // flattened so a line drive stays in the frame
const GRAVITY = 32.2

/** Height in feet after `t` seconds, bouncing off the ground and losing speed each time. */
function hopHeight(start: number, up: number, t: number) {
  let height = start, speed = up, left = t
  for (let bounce = 0; bounce < 4; bounce++) {
    const landing = (speed + Math.sqrt(speed * speed + 2 * GRAVITY * height)) / GRAVITY
    if (left <= landing) return height + speed * left - GRAVITY / 2 * left * left
    left -= landing
    speed = (GRAVITY * landing - speed) * 0.45
    height = 0
  }
  return 0
}

/** Where a fair ball is `seconds` after contact: its launch and spray angles and speed, in perspective. */
export function hitPosition(swing: SwingInfo, contact: Ball, view: PitchView, seconds: number) {
  const { plate, ground, zone, w } = view
  const la = swing.la ?? 12
  const launch = la * Math.PI / 180
  const spray = (swing.sa ?? 0) * Math.PI / 180
  const speed = (swing.ev ?? 85) * 5280 / 3600
  const perFoot = zone.h / 2
  const horizon = (ground.mound - 0.25 * ground.plate) / 0.75
  const start = Math.max(0.3, (ground.plate - plate.y) / (perFoot * HEIGHT_SCALE))
  // A ball hit on the ground is chopped down into the dirt first, whatever its small angle.
  const up = la < 8 ? -45 - Math.max(0, -la) : speed * Math.sin(launch)
  const flat = speed * Math.cos(launch) * seconds
  const near = CAMERA_FT / (CAMERA_FT + flat * Math.cos(spray))
  const x = w / 2 + (plate.x - w / 2) * near + flat * Math.sin(spray) * zone.w / 1.66 * near
  // The ground under the ball. It recedes only part of the way to the horizon, so that a low ball
  // does not seem to climb just by travelling away: the launch angle is what reads on screen.
  const floor = plate.y - (plate.y - horizon) * 0.35 * (1 - near) + start * perFoot * HEIGHT_SCALE * near
  const height = hopHeight(start, up, seconds)
  return { x, floor, y: floor - height * perFoot * HEIGHT_SCALE * near, r: Math.max(contact.r * near, contact.r * 0.16) }
}

function drawFairBall(ctx: CanvasRenderingContext2D, dot: PitchDot, swing: SwingInfo, contact: Ball,
  view: PitchView, ms: number, elapsed: number) {
  if (ms >= HIT_MS) return
  const seconds = Math.max(0, ms - 24) / 1000
  const ball = hitPosition(swing, contact, view, seconds)
  ctx.save()
  ctx.globalAlpha *= clamp((HIT_MS - ms) / 70)
  // The shadow on the ground shows how high the ball is.
  ctx.fillStyle = "rgba(0,0,0,0.4)"
  ctx.beginPath()
  ctx.ellipse(ball.x, ball.floor, ball.r * 1.15, ball.r * 0.45, 0, 0, Math.PI * 2)
  ctx.fill()
  paint(ctx, ball, dot, view.hand, elapsed)
  ctx.restore()
}

// The catcher returns a caught pitch to the pitcher. Times are in normal-speed ms after the
// ball crossed the plate. There is none after a swing that made contact, a ball in the dirt,
// or a wild pitch / passed ball.
export const RETURN_MS = 620
const SETTLE_MS = 20

function returns(dot: PitchDot, swing: SwingInfo | null) {
  return !(swing && swing.detail !== "MISS") && !dot.escape && dot.pz >= 0.65
}

// The catcher settles back into the crouch while the lob is in flight.
const POSE_MS = 650
const releaseAt = (dot: PitchDot, swing: SwingInfo | null) =>
  receiveDelay(dot, swing) + SETTLE_MS + RETURN_RELEASE * POSE_MS

export function returnPose(dot: PitchDot, swing: SwingInfo | null, ms: number) {
  if (!returns(dot, swing)) return 0
  return clamp((ms - receiveDelay(dot, swing) - SETTLE_MS) / POSE_MS)
}

export function awaitingReturn(dot: PitchDot, swing: SwingInfo | null, ms: number) {
  return returns(dot, swing) && ms >= 0 && ms < releaseAt(dot, swing) + RETURN_MS
}

export function drawReturnThrow(ctx: CanvasRenderingContext2D, dot: PitchDot, swing: SwingInfo | null,
  ms: number, view: { from: Point; mitt: Point; hand: Point; releaseHand?: Point; scale: number; side: number }) {
  if (!returns(dot, swing)) return
  const { from: glove, mitt, hand, releaseHand = hand, scale, side } = view
  const caught = receiveDelay(dot, swing)
  const release = releaseAt(dot, swing)
  if (ms < caught || ms >= release + RETURN_MS) return

  const r = 5.2 * scale
  if (ms < release) {
    // At TRANSFER the two joints coincide, so no free-floating interpolation.
    const pose = returnPose(dot, swing, ms)
    const center = pose < TRANSFER ? mitt : hand
    paint(ctx, { x: center.x, y: center.y, r }, dot, side, 0)
    return
  }
  const t = (ms - release) / RETURN_MS
  const e = t * (1.35 - 0.35 * t)
  const ball = {
    x: mix(releaseHand.x, glove.x, e),
    y: mix(releaseHand.y, glove.y, e) - 46 * scale * 4 * t * (1 - t),
    r: mix(r, 1.6 * scale, e),
  }
  paint(ctx, ball, dot, side, (ms - release) * 0.38)
}

export function drawPitchBall(ctx: CanvasRenderingContext2D, dot: PitchDot, swing: SwingInfo | null,
  ms: number, view: PitchView) {
  const { from, plate, mitt, zone, hand, scale, w, h, foulDirection } = view
  const duration = flightMs(dot.velo, dot.pitchType)
  const elapsed = duration + ms
  if (elapsed < 0) return
  const position = (t: number) => pitchPosition(dot, from, plate, zone, scale, t)
  if (ms < 0) {
    const ball = position(elapsed / duration)
    const shutter = dot.pitchType.toLowerCase() === "fastball" ? 19 : 8
    const prev = position(Math.max(0, elapsed - shutter) / duration)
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
    if (swing.detail !== "FOUL") {
      drawFairBall(ctx, dot, swing, ball, view, ms, elapsed)
      return
    }
    // Keep the contact point readable on the first 30 fps frame, matching
    // the barrel's ease out of CONTACT_AT. No separate animation clock.
    const t = Math.max(0, ms - 24) / (480 - 24)
    if (t >= 1) return
    ball.x += w * t * (2 - t) * foulDirection * 0.64
    ball.y += h * (0.17 * t * t - t * (2 - t) * (0.36 + 0.12 * dot.pz))
    ball.r *= 1 + t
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

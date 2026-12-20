// A base runner on the field view: a small figure that leans and pumps its legs
// the way it is heading, and slides into a base.

export type RunnerPose = "stand" | "run" | "slide" | "dive"

/** Distance covered (0–1) for time `t`: a quick start, then full speed into the base. */
export function runProgress(t: number) {
  const start = 0.22
  const c = Math.max(0, Math.min(1, t))
  return c < start ? (c * c) / (2 * start * (1 - start / 2)) : (c - start / 2) / (1 - start / 2)
}

// The body is jointed in three dimensions: a forward, b to the runner's right, h up.
// It is posed in its own frame and projected onto the heading, so a runner coming
// straight at the camera keeps two legs and two shoulders instead of one stick.
/** `color` mixed toward a dark navy by `k` (0 to 1); anything that is not a hex colour is returned as is. */
function shade(color: string, k: number) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return color
  const hex = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]
  const dark = [15, 23, 42]
  const out = [0, 1, 2].map((i) => Math.round(parseInt(hex.slice(i * 2, i * 2 + 2), 16) * (1 - k) + dark[i] * k))
  return `rgb(${out[0]},${out[1]},${out[2]})`
}
/** A white or pale uniform loses its shape against the field unless the shading is stronger. */
function paleness(color: string) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return 0
  const hex = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]
  const [R, G, B] = [0, 1, 2].map((i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16))
  return Math.max(0, Math.min(1, ((0.299 * R + 0.587 * G + 0.114 * B) / 255 - 0.6) / 0.35))
}

export type V = [number, number, number]
export type Body = {
  hip: V; neck: V; head: V
  knee: [V, V]; foot: [V, V]; elbow: [V, V]; hand: [V, V]
  /** Shoulder line turned against the hips, radians */
  twist: number
}

export const HIP_HALF = 2.4
export const SHOULDER_HALF = 3.4
const THIGH = 6
const SHIN = 6.3
const UPPER_ARM = 4.2
const FOREARM = 4.2
const TORSO = 9.5

const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const mixPair = (a: [V, V], b: [V, V], t: number): [V, V] => [mixV(a[0], b[0], t), mixV(a[1], b[1], t)]
function mixBody(a: Body, b: Body, t: number): Body {
  if (t <= 0) return a
  if (t >= 1) return b
  return {
    hip: mixV(a.hip, b.hip, t), neck: mixV(a.neck, b.neck, t), head: mixV(a.head, b.head, t),
    knee: mixPair(a.knee, b.knee, t), foot: mixPair(a.foot, b.foot, t),
    elbow: mixPair(a.elbow, b.elbow, t), hand: mixPair(a.hand, b.hand, t),
    twist: a.twist + (b.twist - a.twist) * t,
  }
}
const ease = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}
export const across = (center: V, half: number, turn: number, side: number): V =>
  [center[0] + side * half * Math.sin(turn), center[1] + side * half * Math.cos(turn), center[2]]

/** Standing, jogging, sprinting or set to go, from the stride phase. */
export function uprightBody(phase: number, mode: "run" | "jog" | "stand" | "ready", covered: number): Body {
  const running = mode === "run" || mode === "jog"
  const swing = mode === "run" ? 0.8 : 0.5
  const tilt = mode === "run" ? 0.26 + 0.14 * Math.max(0, 1 - covered / 18)
    : mode === "jog" ? 0.12 : mode === "ready" ? 0.34 : 0.09
  const twist = running ? 0.34 * Math.sin(phase) * (mode === "run" ? 1 : 0.6) : 0
  const stance = mode === "ready" ? 3.4 : running ? 2.5 : 2.6
  const knee: V[] = [], foot: V[] = []
  for (const k of [0, 1]) {
    const side = k ? 1 : -1
    const th = phase + (k ? Math.PI : 0)
    const thigh = running ? swing * Math.sin(th + 0.6) + 0.1 : mode === "ready" ? 0.55 : 0.16 + 0.04 * side
    const flex = running ? 0.3 + 1.3 * Math.max(0, Math.cos(th - 0.4)) : mode === "ready" ? 1.05 : 0.24
    const shin = thigh - flex
    const kb = side * (HIP_HALF + (stance - HIP_HALF) * 0.5)
    const kx = THIGH * Math.sin(thigh), kh = -THIGH * Math.cos(thigh)
    knee.push([kx, kb, kh])
    foot.push([kx + SHIN * Math.sin(shin), side * stance, kh - SHIN * Math.cos(shin)])
  }
  // The planted foot sets the hip height, so the stride has no skating and no float
  const drop = -Math.min(foot[0][2], foot[1][2])
  const up = (v: V): V => [v[0], v[1], v[2] + drop]
  const hip: V = [0, 0, drop]
  const neck: V = [hip[0] + TORSO * Math.sin(tilt), 0, hip[2] + TORSO * Math.cos(tilt)]
  const head: V = [neck[0] + 5.2 * Math.sin(tilt * 0.5) + 0.4, 0, neck[2] + 5.2 * Math.cos(tilt * 0.5)]
  const elbow: V[] = [], hand: V[] = []
  for (const k of [0, 1]) {
    const side = k ? 1 : -1
    const shoulder = across(neck, SHOULDER_HALF, twist, side)
    const opposite = phase + (k ? 0 : Math.PI)
    const swingA = mode === "run" ? 0.95 : mode === "jog" ? 0.55 : 0
    const upper = running ? swingA * Math.sin(opposite) + tilt * 0.5 : mode === "ready" ? 0.22 : 0.1
    const bend = mode === "run" ? 1.55 : mode === "jog" ? 1.3 : mode === "ready" ? 0.5 : 0.45
    const e: V = [shoulder[0] + UPPER_ARM * Math.sin(upper), shoulder[1] + side * 1.7, shoulder[2] - UPPER_ARM * Math.cos(upper)]
    elbow.push(e)
    hand.push([e[0] + FOREARM * Math.sin(upper + bend), e[1] - side * 0.5, e[2] - FOREARM * Math.cos(upper + bend)])
  }
  return {
    hip, neck, head, twist,
    knee: [up(knee[0]), up(knee[1])], foot: [up(foot[0]), up(foot[1])],
    elbow: [elbow[0], elbow[1]], hand: [hand[0], hand[1]],
  }
}

// Feet-first slide: leaning back on the hands, lead leg out low, the other folded over it
const SLIDE_OUT: Body = {
  hip: [-4, 0, 2.4], neck: [-10.5, 0, 8.2], head: [-13.5, 0, 11.8], twist: 0,
  knee: [[-0.5, -2.2, 5.8], [1.5, 1.2, 3.4]], foot: [[3.5, 0.8, 3.2], [7, 1.2, 1.6]],
  elbow: [[-8.5, -4.8, 3], [-8.5, 4.8, 3]], hand: [[-11.5, -5.5, 0.8], [-11.5, 5.5, 0.8]],
}
// Sitting up on the bag with the hands on the knees
const SLIDE_SIT: Body = {
  hip: [-3, 0, 2.2], neck: [-3.8, 0, 11.4], head: [-4, 0, 16.4], twist: 0,
  knee: [[-0.5, -2, 4.5], [0.5, 1.4, 6.2]], foot: [[2.8, -0.2, 1], [3.8, 1.2, 0.8]],
  elbow: [[-1, -4, 5.5], [-1, 4, 5.5]], hand: [[1.8, -2.2, 6.8], [1.8, 2.2, 6.8]],
}
// Head-first dive: flat out, arms reaching, legs trailing
const DIVE: Body = {
  hip: [-13, 0, 2.6], neck: [-4, 0, 3.6], head: [0.2, 0, 4.6], twist: 0,
  knee: [[-18, -1.6, 2.6], [-18.3, 1.6, 2.4]], foot: [[-23.5, -1.8, 1.8], [-23.8, 1.8, 1.5]],
  elbow: [[-0.5, -3.2, 2.4], [-0.5, 3.2, 2.4]], hand: [[5.5, -3, 1.4], [5.5, 3, 1.4]],
}

/** Knee or elbow for a two-bone limb from `from` to `to`, bending toward `side` (+1 forward, -1 down/back). */
export function bend(from: V, to: V, upper: number, lower: number, side: number): V {
  const dx = to[0] - from[0], dh = to[2] - from[2]
  const dist = Math.max(0.001, Math.hypot(dx, dh))
  const reach = Math.min(dist, upper + lower - 0.01)
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach)
  const out = Math.sqrt(Math.max(0, upper * upper - along * along))
  const ux = dx / dist, uh = dh / dist
  const px = -uh * side, ph = ux * side
  return [from[0] + ux * along + px * out, from[1] + (to[1] - from[1]) * (along / upper) * 0.5, from[2] + uh * along + ph * out]
}

export function reachArm(shoulder: V, hand: V): V {
  const dist = Math.hypot(hand[0] - shoulder[0], hand[2] - shoulder[2])
  const half = Math.max(4.2, dist / 2 + 0.1)
  const a = bend(shoulder, hand, half, half, 1)
  const b = bend(shoulder, hand, half, half, -1)
  return a[2] < b[2] ? a : b
}

/** Draws a posed body at the origin, turned to face `(ux, uy)` on the screen. */
export function paintBody(
  ctx: CanvasRenderingContext2D, body: Body, reach: number, ux: number, uy: number, color: string, accent: string,
  /** A fielder: cap colour apart from the jersey, and which hand wears the glove (0 far, 1 near) */
  gear: {
    cap?: string; mitt?: number; mittTilt?: number
    /** An umpire: trousers colour, sleeves to the wrist, fists, and no legs when only the top shows */
    pants?: string; sleeves?: boolean; fist?: number; upperOnly?: boolean
  } = {},
) {
  const skin = "#f5c5a3"
  const pale = paleness(color)
  const limb = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, stroke: string, width: number) => {
    // A dark edge keeps the figure readable against the grass
    for (const [style, w] of [["#0f172a", width + 1.8], [stroke, width]] as const) {
      ctx.strokeStyle = style
      ctx.lineWidth = w
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.lineTo(cx, cy)
      ctx.stroke()
    }
  }

  // Project the body frame onto the screen along the heading (the ground is foreshortened)
  const at = (v: V): [number, number] => [
    (v[0] + reach) * ux - v[1] * uy,
    ((v[0] + reach) * uy + v[1] * ux) * 0.6 - v[2],
  ]
  const depth = (v: V) => (v[0] + reach) * uy + v[1] * ux
  const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]

  const hipsL = across(body.hip, HIP_HALF, -body.twist * 0.5, -1)
  const hipsR = across(body.hip, HIP_HALF, -body.twist * 0.5, 1)
  const shoulders = [across(body.neck, SHOULDER_HALF, body.twist, -1), across(body.neck, SHOULDER_HALF, body.twist, 1)]
  const hips = [hipsL, hipsR]
  const torsoDepth = depth(body.hip)

  const parts: { depth: number; draw: () => void }[] = []
  for (const k of [0, 1]) {
    const hp = at(hips[k]), kn = at(body.knee[k]), ft = at(body.foot[k])
    const legDepth = depth(mid(body.knee[k], body.foot[k]))
    if (!gear.upperOnly) parts.push({
      depth: legDepth, draw: () => {
        limb(hp[0], hp[1], kn[0], kn[1], ft[0], ft[1], gear.pants ?? (legDepth > torsoDepth ? "#eef2f7" : "#b4c0cf"), 3.6)
        // Spikes point the way the runner is going
        const toe = at([body.foot[k][0] + 2.8, body.foot[k][1], body.foot[k][2] + 0.2])
        limb(ft[0], ft[1], (ft[0] + toe[0]) / 2, (ft[1] + toe[1]) / 2, toe[0], toe[1], "#1e293b", 2.6)
      },
    })
    const sh = at(shoulders[k]), el = at(body.elbow[k]), hd = at(body.hand[k])
    const armDepth = depth(mid(body.elbow[k], body.hand[k]))
    parts.push({
      depth: armDepth, draw: () => {
        limb(el[0], el[1], (el[0] + hd[0]) / 2, (el[1] + hd[1]) / 2, hd[0], hd[1], gear.sleeves ? color : skin, gear.sleeves ? 3.2 : 2.4)
        limb(sh[0], sh[1], (sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, el[0], el[1], shade(color, 0.05 + 0.1 * pale + (armDepth > torsoDepth ? 0 : 0.1 + 0.1 * pale)), 3.4)
        if (gear.fist) {
          ctx.beginPath()
          ctx.arc(hd[0], hd[1], gear.fist, 0, Math.PI * 2)
          ctx.fillStyle = skin
          ctx.fill()
          ctx.lineWidth = 0.9
          ctx.strokeStyle = "#0f172a"
          ctx.stroke()
        }
        if (gear.mitt === k) {
          ctx.beginPath()
          ctx.ellipse(hd[0], hd[1], 3.6, 4, -0.5 + (gear.mittTilt ?? 0), 0, Math.PI * 2)
          ctx.fillStyle = "#bf7738"
          ctx.fill()
          ctx.lineWidth = 1.4
          ctx.strokeStyle = "#0f172a"
          ctx.stroke()
        }
      },
    })
  }
  parts.push({
    depth: torsoDepth, draw: () => {
      // Shoulders, chest and hips as one shape with some thickness, a belt across the hips
      const quad = [shoulders[0], shoulders[1], hipsR, hipsL].map(at)
      ctx.beginPath()
      quad.forEach(([qx, qy], i) => (i ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy)))
      ctx.closePath()
      ctx.lineJoin = "round"
      ctx.strokeStyle = "#0f172a"
      ctx.lineWidth = 6
      ctx.stroke()
      // Lit from the upper left; a pale jersey is shaded harder so the chest, arms and trousers separate
      const lit = at(shoulders[0]), dim = at(shoulders[1])
      const tone = ctx.createLinearGradient(lit[0], lit[1], dim[0] === lit[0] && dim[1] === lit[1] ? lit[0] + 1 : dim[0], dim[1])
      tone.addColorStop(0, color)
      tone.addColorStop(1, shade(color, 0.1 + 0.2 * pale))
      ctx.fillStyle = tone
      ctx.fill()
      ctx.strokeStyle = tone
      ctx.lineWidth = 4.2
      ctx.stroke()
      const bl = at(hipsL), br = at(hipsR)
      ctx.strokeStyle = `rgba(15,23,42,${0.22 + 0.25 * pale})`
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(bl[0], bl[1] + 1.6)
      ctx.lineTo(br[0], br[1] + 1.6)
      ctx.stroke()
      ctx.strokeStyle = accent
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(bl[0], bl[1])
      ctx.lineTo(br[0], br[1])
      ctx.stroke()
    },
  })
  parts.sort((p, q) => p.depth - q.depth).forEach((part) => part.draw())

  // Head: face and brim when coming toward the camera, only the back of the helmet going away
  const [hx, hy] = at(body.head)
  const facing = uy > -0.3
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(hx, hy, 4.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = gear.cap ?? color
  ctx.beginPath()
  if (facing) ctx.arc(hx, hy - 0.5, 4.6, Math.PI, Math.PI * 2)
  else ctx.arc(hx, hy - 0.2, 4.6, Math.PI * 0.86, Math.PI * 2.14)
  ctx.fill()
  if (!facing) {
    // The rim of the helmet, so the back of the head reads as a helmet and not a coloured ball
    ctx.strokeStyle = "rgba(15,23,42,0.55)"
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.arc(hx, hy - 0.2, 4.6, Math.PI * 0.86, Math.PI * 2.14)
    ctx.closePath()
    ctx.stroke()
  }
  if (facing) {
    ctx.fillStyle = gear.cap ?? color
    ctx.strokeStyle = "#0f172a"
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(hx + ux * (3.4 + 1.6 * Math.abs(ux)), hy - 0.9 + Math.max(0, uy) * 2.4 + 0.5 * (1 - Math.abs(ux)),
      2.2 + (1 - Math.abs(ux)) * 1.8 + Math.abs(ux) * 1.1, 1.3 - 0.4 * Math.abs(ux), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "rgba(0,0,0,0.28)"
    ctx.fill()
    ctx.stroke()
  }
}

export function drawRunner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  heading: { x: number; y: number },
  /** Feet covered so far; drives the stride. */
  covered: number,
  pose: RunnerPose,
  color: string,
  accent: string,
  /** Safe or out, once the call is made. */
  call?: string,
  /** Signed time since arrival, used only for a feet-first slide. */
  afterArrivalMs = 0,
  motion: { jog?: boolean; ready?: boolean; slideT?: number } = {},
) {
  const length = Math.hypot(heading.x, heading.y) || 1
  const ux = heading.x / length
  const uy = heading.y / length
  const phase = covered * (motion.jog ? 0.31 : 0.42)

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  ctx.fillStyle = "rgba(0,0,0,0.3)"
  ctx.beginPath()
  ctx.ellipse(0, 0, 9, 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
  if (call) {
    ctx.strokeStyle = call
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Which body is on screen: running or standing, folding into a slide or a dive, then back up
  const entry = Math.max(0, Math.min(1, (motion.slideT ?? 1) * 2))
  const mode = motion.ready ? "ready" : motion.jog ? "jog" : "run"
  const moving = pose === "run" || (pose === "slide" && entry === 0)
  const upright = uprightBody(phase, moving ? mode : motion.ready ? "ready" : "stand", covered)
  let body = upright
  let reach = 0
  if (pose === "dive" && afterArrivalMs < 500) {
    const rise = ease((afterArrivalMs - 200) / 300)
    body = mixBody(mixBody(uprightBody(phase, mode, covered), DIVE, entry), uprightBody(phase, "stand", covered), rise)
    reach = -7 * entry * (1 - rise)
  } else if (pose === "slide" && afterArrivalMs < 720 && entry > 0) {
    const tuck = ease((afterArrivalMs - 90) / 300)
    const rise = ease((afterArrivalMs - 300) / 420)
    const low = mixBody(SLIDE_OUT, SLIDE_SIT, tuck)
    body = mixBody(mixBody(uprightBody(phase, mode, covered), low, entry), uprightBody(phase, "stand", covered), rise)
    reach = -6.5 * entry * (1 - rise)
  }

  paintBody(ctx, body, reach, ux, uy, color, accent)
  ctx.restore()
}

// Catcher's view: third is always screen left, regardless of batting side.
// Times are in windup units, measured from motion and plate crossing.
export function drawLeadOff(
  ctx: CanvasRenderingContext2D, x: number, y: number, scale: number,
  color: string, delivery: number, afterPlate: number, advances: boolean,
) {
  const smooth = (v: number) => {
    const t = Math.max(0, Math.min(1, v))
    return t * t * (3 - 2 * t)
  }
  // Shuffle out in two steps. Retrace them on a take, foul or held runner.
  const back = advances ? 0 : smooth(afterPlate / 0.54)
  const lead = smooth((delivery - 0.12) / 0.6) * (1 - back)
  const extra = smooth((delivery - 0.8) / 0.62) * (1 - back)
  const run = advances ? Math.max(0, afterPlate) : 0
  // Fade after the first strides. FieldView shows the full recorded advance.
  if (run >= 1.55) return
  const push = smooth(run / 0.34)
  const distance = 47 * run * run / (run + 0.38)
  const step = Math.sin(Math.PI * (lead + extra))
  const offset = 8 + 10 * lead + 9 * extra + distance
  ctx.save()
  ctx.translate(x - offset * scale, y + (1 + offset * 0.23) * scale)
  ctx.scale(0.55 * scale, 0.55 * scale)
  ctx.globalAlpha *= 1 - smooth((run - 1.12) / 0.43)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.fillStyle = "rgba(0,0,0,0.32)"
  ctx.beginPath()
  ctx.ellipse(0, 0, 10, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  // Set to go toward third: shuffling with the lead foot reaching, then the same sprint as any runner
  const set = uprightBody(0, "ready", 0)
  const shuffle: Body = {
    ...set,
    foot: [[set.foot[0][0] + 3 * step, set.foot[0][1], set.foot[0][2] + 2 * step], [set.foot[1][0] - 1.5 * step, set.foot[1][1], set.foot[1][2]]],
  }
  const body = mixBody(shuffle, uprightBody(distance * 0.33, "run", distance), push)
  paintBody(ctx, body, 0, -0.97, 0.24, color, "#e2e8f0")
  ctx.restore()
}

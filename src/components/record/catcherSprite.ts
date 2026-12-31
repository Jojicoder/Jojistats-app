import { splinePose } from "./spline.ts"
import { spriteKit } from "./spriteKit.ts"
// The catcher from behind, low in the frame: a small crouch that leaves the
// pitch and the batter clear, and a mitt that goes to where the ball crosses.

type Point = { x: number; y: number }

export type CatchPlan = {
  skin?: string
  /** Where the pitch crosses; absent between pitches. */
  target?: Point
  /** Progress of the flight, 0 at release and 1 on arrival. */
  flight: number
  /** Milliseconds since the ball arrived, negative before that. */
  sinceArrival: number
  velo?: number
  escape?: "wild_pitch" | "passed_ball"
  low?: boolean
  foul?: boolean
  /** False when the bat meets the ball. */
  catches: boolean
  /** Progress of the throw back to the pitcher, 0 when not throwing. */
  throwBack?: number
}

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

export const RETURN_RELEASE = 0.4
export const TRANSFER = 0.16

// Angles in the catcher's local frame. Interpolate the rotations, never
// the independently moving elbow and wrist. The ball stays with the hand.
const armKeys = [
  { at: 0, upper: 0, lower: 120 },
  { at: TRANSFER, upper: 61, lower: 192 },
  { at: 0.22, upper: 46, lower: 211 },
  { at: 0.32, upper: 3, lower: 278 },
  { at: RETURN_RELEASE, upper: -38, lower: 246 },
  // Follow through: the arm swings down and across, the forearm trailing below the elbow (a bend of
  // about 60 degrees, then less) instead of folding back on the upper arm.
  { at: 0.55, upper: 38, lower: 98 },
  { at: 0.7, upper: 66, lower: 100 },
  { at: 1, upper: 0, lower: 120 },
]

function returnBody(t: number, low: boolean) {
  const rise = smooth(t / 0.36) * (1 - smooth((t - 0.54) / 0.46))
  const coil = smooth(t / 0.29) * (1 - smooth((t - 0.29) / 0.18))
  const step = smooth((t - 0.29) / 0.22) * (1 - smooth((t - 0.51) / 0.49))
  return { shift: 4 * coil - 5 * step, lift: (low ? 12 : 16) * rise, turn: 4 * coil - 5 * step }
}

function throwingArm(top: Point, scale: number, t: number, rest: Point) {
  const upper = 16 * scale, lower = 13.5 * scale
  const dx = rest.x - top.x, dy = rest.y - top.y
  const elbowAngle = Math.acos(Math.max(-1, Math.min(1,
    (dx * dx + dy * dy - upper * upper - lower * lower) / (2 * upper * lower))))
  const a = Math.atan2(dy, dx) - Math.atan2(lower * Math.sin(elbowAngle), upper + lower * Math.cos(elbowAngle))
  const keys = armKeys.map(k => k.at === 0 || k.at === 1
    ? { at: k.at, upper: a * 180 / Math.PI, lower: (a + elbowAngle) * 180 / Math.PI } : k)
  const angle = splinePose(keys, t)
  const end = (p: Point, degrees: number, length: number) => ({
    x: p.x + length * Math.cos(degrees * Math.PI / 180),
    y: p.y + length * Math.sin(degrees * Math.PI / 180),
  })
  const elbow = end(top, angle.upper, upper)
  return { elbow, hand: end(elbow, angle.lower, lower) }
}

export function drawCatcher(
  ctx: CanvasRenderingContext2D,
  x: number,
  plateY: number,
  bottom: number,
  scale: number,
  color: string,
  secondary: string,
  accent: string,
  plan: CatchPlan,
) {
  const s = scale
  // The mitt waits just under the zone, reaches as the ball comes in, gives a
  // little on the catch, then returns
  const set = { x: x - 16 * s, y: Math.max(plateY - 17 * s, bottom - 53 * s) }
  const reach = plan.target && plan.catches
    ? smooth((plan.flight - 0.35) / 0.65) * (1 - smooth((plan.sinceArrival - 620) / 360))
    : 0
  const give = plan.catches && !plan.escape && plan.sinceArrival >= 0
    ? Math.sin(Math.PI * Math.min(1, plan.sinceArrival / 240))
    : 0
  // A foul or a ball in play only makes the mitt flinch
  const flinch = !plan.catches && plan.sinceArrival >= 0
    ? Math.sin(Math.PI * Math.min(1, plan.sinceArrival / 260))
    : 0
  const mitt = {
    x: set.x + ((plan.target?.x ?? set.x) - set.x) * reach,
    y: set.y + ((plan.target?.y ?? set.y) - set.y) * reach + 4 * flinch * s,
  }
  // A wild pitch beats the reach. A passed ball gets to the pocket first.
  if (plan.escape === "wild_pitch") {
    mitt.x += (set.x - mitt.x) * 0.38 * reach
    mitt.y -= 6 * s * reach
  }
  const block = plan.low ? reach : 0
  const frame = plan.catches && !plan.low ? smooth(plan.sinceArrival / 145) * reach : 0
  mitt.x += (set.x - mitt.x) * 0.075 * frame
  const tb = plan.throwBack ?? 0
  const low = !!plan.low
  const body = returnBody(tb, low)
  const gather = smooth(tb / TRANSFER)
  const relax = smooth((tb - 0.68) / 0.32)
  const hips = bottom + (4 - body.lift * 0.45) * s
  const receivingY = 17 + 12 * reach - 18 * block + (plan.foul ? 9 : 3) * flinch
  const shoulderY = bottom - (receivingY * (1 - gather) + (24 - 7 * relax) * gather + body.lift) * s
  const headY = shoulderY - 9 * s
  const lean = (Math.max(-20 * s, Math.min(20 * s, (mitt.x - set.x) * (0.26 + block * 0.24)))
    + flinch * 5 * s) * (1 - gather) + body.shift * s
  const top = { x: x + lean + 14 * s, y: shoulderY + (2 + body.turn) * s }
  // The throwing arm hangs from the shoulder, only a little bent. (It used to rest on a point at the hip,
  // closer than the arm is long, which folded the elbow out sideways.)
  const rest = { x: top.x + 5 * s + 2 * s * give, y: top.y + 25 * s - 2 * s * reach }
  const { elbow: elbowOff, hand } = throwingArm(top, s, tb, rest)
  if (tb > 0) {
    // Pocket meets the palm before the throwing elbow rises. The glove
    // then separates and counterbalances the step towards the mound.
    const split = smooth((tb - TRANSFER) / 0.15)
    const tuckX = x + lean - 17 * s
    const tuckY = shoulderY + 4 * s
    const carry = (a: number, palm: number, tuck: number, home: number) => {
      const close = palm + (tuck - palm) * split
      return a + (close + (home - close) * relax - a) * gather
    }
    mitt.x = carry(mitt.x, hand.x, tuckX, set.x)
    mitt.y = carry(mitt.y, hand.y, tuckY, set.y)
  }

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  // Keep the elbow visible as the mitt reaches into the magnified zone.
  // Drawn before the body: seen from behind, the arm reaches out beyond it
  const shoulder = { x: x + lean - 14 * s, y: shoulderY + (2 - body.turn) * s }
  // The strike-zone overlay is much taller than the catcher. Project
  // its target into the catcher's reach, leaving the pitch marker intact.
  const aimX = mitt.x - 2 * s - shoulder.x
  const aimY = mitt.y + 7 * s - shoulder.y
  const bone = 19 * s
  const recoil = (give * 5 * ((plan.velo ?? 90) / 90) ** 2 - frame * 2) * s * (1 - gather)
  const distance = Math.hypot(aimX, aimY + recoil) || 1
  const factor = Math.min(1, 1.94 * bone / distance)
  // The mitt itself always goes to where the ball crosses, so the ball ends in
  // the pocket. A pitch beyond the arm's reach is not met by a stretched arm:
  // the arm stays at its natural length and fades, leaving the mitt to catch.
  const armAlpha = Math.max(0, Math.min(1, 1 - (distance - 1.94 * bone) / (1.1 * bone)))
  const dx = aimX * factor
  const dy = (aimY + recoil) * factor
  const wrist = { x: shoulder.x + dx, y: shoulder.y + dy }
  mitt.y += recoil
  const span = Math.hypot(dx, dy)
  const bend = Math.sqrt(Math.max(0, bone * bone - (span * span) / 4))
  // Stay on the same elbow branch as the glove crosses shoulder height.
  const angle = Math.atan2(dy, dx)
  // The elbow points out and down, away from the body, whichever way the mitt reaches. Of the two
  // sides of the shoulder-to-mitt line take the outer one; near the switch the arm briefly straightens
  // rather than popping across.
  const side = Math.tanh(-4 * (Math.sin(angle) + Math.cos(angle) * 0.8))
  const elbow = {
    x: shoulder.x + dx / 2 + Math.sin(angle) * bend * side,
    y: shoulder.y + dy / 2 - Math.cos(angle) * bend * side,
  }
  const kit = spriteKit(ctx, 2.58 * s, color, accent, plan.skin)
  const point = (v: Point): [number, number] => [v.x, v.y]
  ctx.save()
  ctx.globalAlpha *= armAlpha
  if (armAlpha > 0.02) kit.arm(point(shoulder), point(elbow), point(wrist), true)
  ctx.restore()
  kit.arm(point(top), point(elbowOff), point(hand), true)
  kit.palm(point(hand))

  const neck: [number, number] = [x + lean, shoulderY]
  const head: [number, number] = [x + lean, headY - 2 * s]
  kit.collar(neck, head)
  kit.torso([x + lean * 0.35, hips], neck, -1)
  // Shoulder pads and crossed harness on the back of the protector.
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(x + lean + side * 13 * s, shoulderY + (2 + side * body.turn) * s, 6.5 * s, 5.5 * s, side * 0.42, 0, Math.PI * 2)
    ctx.fillStyle = secondary
    ctx.fill()
  }
  for (const [stroke, width] of [[secondary, 3.6], [accent, 0.85]] as const) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width * s
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(x + lean + side * 9 * s, shoulderY + side * body.turn * s)
      ctx.lineTo(x + lean * 0.35 - side * 8 * s, hips)
      ctx.stroke()
    }
  }
  // The mask stays strapped on as the catcher rises.
  kit.head(head, 0, -1, "mask", secondary)
  kit.mitt(point(mitt), -0.25, true, !plan.escape && plan.catches && plan.sinceArrival >= 0 && reach > 0.5 && tb <= TRANSFER)
  ctx.restore()
  // The throwing hand is reported too, for a ball that leaves it.
  // Sample the same rig at release even when a virtual frame skips that key.
  if (tb < RETURN_RELEASE) return Object.assign(mitt, { hand, releaseHand: hand })
  const release = returnBody(RETURN_RELEASE, low)
  const origin = { x: x + (14 + release.shift) * s, y: bottom + (-22 - release.lift + release.turn) * s }
  const releaseHand = throwingArm(origin, s, RETURN_RELEASE, rest).hand
  return Object.assign(mitt, { hand, releaseHand })
}

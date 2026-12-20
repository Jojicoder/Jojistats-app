import { spriteKit } from "./spriteKit.ts"
// The catcher from behind, low in the frame: a small crouch that leaves the
// pitch and the batter clear, and a mitt that goes to where the ball crosses.

type Point = { x: number; y: number }

export type CatchPlan = {
  /** Where the pitch crosses; absent between pitches. */
  target?: Point
  /** Progress of the flight, 0 at release and 1 on arrival. */
  flight: number
  /** Milliseconds since the ball arrived, negative before that. */
  sinceArrival: number
  /** False when the bat meets the ball. */
  velo?: number
  escape?: "wild_pitch" | "passed_ball"
  low?: boolean
  foul?: boolean
  catches: boolean
  /** Progress of the throw back to the pitcher, 0 when not throwing. */
  throwBack?: number
}

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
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
  const hips = bottom + 4 * s
  const shoulderY = bottom - (17 + 12 * reach - 18 * block + (plan.foul ? 9 : 3) * flinch) * s
  const headY = shoulderY - 9 * s
  // The body shifts a little toward a wide pitch
  const lean = Math.max(-20 * s, Math.min(20 * s, (mitt.x - set.x) * (0.26 + block * 0.24))) + flinch * 5 * s

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  // Keep the elbow visible as the mitt reaches into the magnified zone.
  // Drawn before the body: seen from behind, the arm reaches out beyond it
  const shoulder = { x: x + lean - 14 * s, y: shoulderY + 2 * s }
  // The strike-zone overlay is much taller than the catcher. Project
  // its target into the catcher's reach, leaving the pitch marker intact.
  const aimX = mitt.x - 2 * s - shoulder.x
  const aimY = mitt.y + 7 * s - shoulder.y
  const bone = 19 * s
  const distance = Math.hypot(aimX, aimY) || 1
  const factor = Math.min(1, 1.94 * bone / distance)
  // The mitt itself always goes to where the ball crosses, so the ball ends in
  // the pocket. A pitch beyond the arm's reach is not met by a stretched arm:
  // the arm stays at its natural length and fades, leaving the mitt to catch.
  const armAlpha = Math.max(0, Math.min(1, 1 - (distance - 1.94 * bone) / (1.1 * bone)))
  const truth = { x: mitt.x, y: mitt.y }
  const dx = aimX * factor
  const dy = aimY * factor + (give * 5 * ((plan.velo ?? 90) / 90) ** 2 - frame * 2) * s
  const wrist = { x: shoulder.x + dx, y: shoulder.y + dy }
  mitt.x = factor < 1 ? truth.x : wrist.x + 2 * s
  mitt.y = factor < 1 ? truth.y + (give * 5 * ((plan.velo ?? 90) / 90) ** 2 - frame * 2) * s : wrist.y - 7 * s
  const span = Math.hypot(dx, dy) || 1
  const bend = Math.sqrt(Math.max(0, bone * bone - (span * span) / 4))
  // Perpendicular to the reach, on the side away from the body
  const out = dy > 0 ? -1 : 1
  const elbow = {
    x: shoulder.x + dx / 2 + (out * dy / span) * bend,
    y: shoulder.y + dy / 2 - (out * dx / span) * bend,
  }
  const kit = spriteKit(ctx, 2.58 * s, color, accent)
  const point = (v: Point): [number, number] => [v.x, v.y]
  ctx.save()
  ctx.globalAlpha *= armAlpha
  if (armAlpha > 0.02) kit.arm(point(shoulder), point(elbow), point(wrist), true)
  ctx.restore()
  const top: Point = { x: x + lean + 14 * s, y: shoulderY + 2 * s }
  const handRest: Point = { x: x + 21 * s + lean * 0.5 + 3 * s * give, y: hips - 8 * s - 3 * s * reach }
  const elbowRest: Point = { x: top.x + 15 * s + 2 * s * reach, y: (top.y + handRest.y) / 2 }
  // A throw back to the pitcher, seen from behind. The upper arm goes out to the side, the
  // forearm stands up beside the head, the hand whips up and away at the release, then the
  // arm swings down across the body and settles. Positions are from the shoulder, in sprite
  // units; each bone stays about 15 long so the arm never stretches.
  const rel = (p: Point) => ({ x: (p.x - top.x) / s, y: (p.y - top.y) / s })
  const keys = [
    { t: 0, e: rel(elbowRest), h: rel(handRest) },
    { t: 0.22, e: { x: 15, y: 3 }, h: { x: 13, y: -12 } },   // cocked
    { t: 0.4, e: { x: 12, y: -6 }, h: { x: 7, y: -20 } },    // release
    { t: 0.7, e: { x: 9, y: 7 }, h: { x: -1, y: 13 } },      // follow-through
    { t: 1, e: rel(elbowRest), h: rel(handRest) },
  ]
  const tb = plan.throwBack ?? 0
  let elbowOff = elbowRest
  let hand = handRest
  if (tb > 0 && tb < 1) {
    let k = 0
    while (k < keys.length - 2 && tb > keys[k + 1].t) k++
    const a = keys[k]
    const b = keys[k + 1]
    const u = smooth((tb - a.t) / (b.t - a.t))
    const lerp = (p: Point, q: Point): Point => ({ x: top.x + (p.x + (q.x - p.x) * u) * s, y: top.y + (p.y + (q.y - p.y) * u) * s })
    elbowOff = lerp(a.e, b.e)
    hand = lerp(a.h, b.h)
  }
  kit.arm(point(top), point(elbowOff), point(hand), true)
  kit.palm(point(hand))

  const neck: [number, number] = [x + lean, shoulderY]
  const head: [number, number] = [x + lean, headY - 2 * s]
  kit.collar(neck, head)
  kit.torso([x, hips], neck, -1)
  // Shoulder pads and crossed harness on the back of the protector.
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(x + lean + side * 13 * s, shoulderY + 2 * s, 6.5 * s, 5.5 * s, side * 0.42, 0, Math.PI * 2)
    ctx.fillStyle = secondary
    ctx.fill()
  }
  for (const [stroke, width] of [[secondary, 3.6], [accent, 0.85]] as const) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width * s
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(x + lean + side * 9 * s, shoulderY)
      ctx.lineTo(x - side * 8 * s, hips)
      ctx.stroke()
    }
  }
  kit.head(head, 0, -1, "mask", secondary)
  kit.mitt(point(mitt), -0.25, true, !plan.escape && plan.catches && plan.sinceArrival >= 0 && reach > 0.5)
  ctx.restore()
  // The throwing hand is reported too, for a ball that leaves it.
  return Object.assign(mitt, { hand: { x: hand.x, y: hand.y } as Point })
}

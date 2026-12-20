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
  low?: boolean
  foul?: boolean
  catches: boolean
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
  const give = plan.catches && plan.sinceArrival >= 0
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
  const factor = Math.min(1, 1.94 * bone / (Math.hypot(aimX, aimY) || 1))
  const dx = aimX * factor
  const dy = aimY * factor + (give * 5 - frame * 2) * s
  const wrist = { x: shoulder.x + dx, y: shoulder.y + dy }
  mitt.x = wrist.x + 2 * s
  mitt.y = wrist.y - 7 * s
  const span = Math.hypot(dx, dy) || 1
  const bend = Math.sqrt(Math.max(0, bone * bone - (span * span) / 4))
  // Perpendicular to the reach, on the side away from the body
  const out = dy > 0 ? -1 : 1
  const elbow = {
    x: shoulder.x + dx / 2 + (out * dy / span) * bend,
    y: shoulder.y + dy / 2 - (out * dx / span) * bend,
  }
  for (const [style, width] of [["#0f172a", 8.4 * s], [color, 6.8 * s]] as const) {
    ctx.strokeStyle = style
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(shoulder.x, shoulder.y)
    ctx.lineTo(elbow.x, elbow.y)
    ctx.lineTo(wrist.x, wrist.y)
    ctx.stroke()
  }

  // The bare hand rests on the thigh behind the mitt arm, ready to take the ball out of the glove
  {
    const top = { x: x + lean + 14 * s, y: shoulderY + 2 * s }
    const hand = { x: x + 21 * s + lean * 0.5 + 3 * s * give, y: hips - 8 * s - 3 * s * reach }
    const elbowOff = { x: top.x + 15 * s + 2 * s * reach, y: (top.y + hand.y) / 2 }
    for (const [style, width] of [["#0f172a", 8 * s], [color, 6.4 * s]] as const) {
      ctx.strokeStyle = style
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(top.x, top.y)
      ctx.lineTo(elbowOff.x, elbowOff.y)
      ctx.lineTo(hand.x, hand.y)
      ctx.stroke()
    }
    ctx.fillStyle = "#e5b48f"
    ctx.beginPath()
    ctx.arc(hand.x, hand.y, 3.6 * s, 0, Math.PI * 2)
    ctx.fill()
  }

  // Jersey back
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x - 17 * s, hips)
  ctx.quadraticCurveTo(x + lean - 29 * s, shoulderY, x + lean - 14 * s, shoulderY - 4 * s)
  ctx.quadraticCurveTo(x + lean, shoulderY - 9 * s, x + lean + 14 * s, shoulderY - 4 * s)
  ctx.quadraticCurveTo(x + lean + 29 * s, shoulderY, x + 17 * s, hips)
  ctx.fill()
  ctx.strokeStyle = "#0f172a"
  ctx.lineWidth = 1.6 * s
  ctx.stroke()
  // Protector straps
  ctx.strokeStyle = secondary
  ctx.lineWidth = 3 * s
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x + lean + side * 9 * s, shoulderY - 5 * s)
    ctx.lineTo(x - side * 10 * s, hips)
    ctx.stroke()
  }

  // Neck, then the helmet with the mask straps at the sides
  ctx.fillStyle = "#e5b48f"
  ctx.fillRect(x + lean - 4 * s, headY + 5 * s, 8 * s, 8 * s)
  ctx.fillStyle = secondary
  ctx.beginPath()
  ctx.arc(x + lean, headY, 9.5 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 1.6 * s
  ctx.beginPath()
  ctx.arc(x + lean, headY, 9.5 * s, Math.PI * 0.12, Math.PI * 0.88)
  ctx.stroke()
  // Back plate of the mask frame and the ear flaps
  ctx.strokeStyle = "#0f172a"
  ctx.lineWidth = 1.2 * s
  ctx.beginPath()
  ctx.arc(x + lean, headY, 9.5 * s, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = "rgba(0,0,0,0.22)"
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(x + lean + side * 9 * s, headY + 2 * s, 2.6 * s, 4.6 * s, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Mitt: the back of the glove, thumb toward the body
  ctx.fillStyle = "#6b3f1e"
  ctx.strokeStyle = "#3b220e"
  ctx.lineWidth = 1.8 * s
  ctx.beginPath()
  ctx.ellipse(mitt.x, mitt.y, 11.5 * s, 10.5 * s, -0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(mitt.x + 9 * s, mitt.y + 2 * s, 4 * s, 7 * s, -0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // Pocket, darker once the ball is in it
  ctx.fillStyle = plan.catches && plan.sinceArrival >= 0 && reach > 0.5 ? "#2a1708" : "#4a2a12"
  ctx.beginPath()
  ctx.arc(mitt.x - s, mitt.y - s, 5.5 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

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
  const set = { x: x - 7 * s, y: plateY - 17 * s }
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
    y: set.y + ((plan.target?.y ?? set.y) - set.y) * reach + (5 * give + 4 * flinch) * s,
  }
  const hips = bottom + 4 * s
  const shoulderY = bottom - 17 * s
  const headY = shoulderY - 9 * s
  // The body shifts a little toward a wide pitch
  const lean = (mitt.x - set.x) * 0.18

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  // Jersey back
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x - 17 * s, hips)
  ctx.quadraticCurveTo(x + lean - 29 * s, shoulderY, x + lean - 14 * s, shoulderY - 4 * s)
  ctx.quadraticCurveTo(x + lean, shoulderY - 9 * s, x + lean + 14 * s, shoulderY - 4 * s)
  ctx.quadraticCurveTo(x + lean + 29 * s, shoulderY, x + 17 * s, hips)
  ctx.fill()
  // Protector straps
  ctx.strokeStyle = secondary
  ctx.lineWidth = 3 * s
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x + lean + side * 9 * s, shoulderY - 5 * s)
    ctx.lineTo(x - side * 10 * s, hips)
    ctx.stroke()
  }

  // Helmet with the mask straps at the sides
  ctx.fillStyle = secondary
  ctx.beginPath()
  ctx.arc(x + lean, headY, 9.5 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 1.6 * s
  ctx.beginPath()
  ctx.arc(x + lean, headY, 9.5 * s, Math.PI * 0.12, Math.PI * 0.88)
  ctx.stroke()

  // Glove arm, from the left shoulder to the mitt. The pitch is plotted well
  // above the crouch, so a far reach fades the arm out rather than stretch it
  const shoulder = { x: x + lean - 19 * s, y: shoulderY + 1 * s }
  const span = Math.hypot(mitt.x - shoulder.x, mitt.y - shoulder.y)
  const armAlpha = 1 - smooth((span - 34 * s) / (16 * s))
  const elbow = {
    x: Math.min(shoulder.x, mitt.x) - 9 * s,
    y: (shoulder.y + mitt.y) / 2 + 7 * s,
  }
  if (armAlpha > 0) {
    ctx.save()
    ctx.globalAlpha *= armAlpha
    ctx.strokeStyle = color
    ctx.lineWidth = 7.5 * s
    ctx.beginPath()
    ctx.moveTo(shoulder.x, shoulder.y)
    ctx.lineTo(elbow.x, elbow.y)
    ctx.stroke()
    ctx.strokeStyle = "#f5c5a3"
    ctx.lineWidth = 4.5 * s
    ctx.beginPath()
    ctx.moveTo(elbow.x, elbow.y)
    ctx.lineTo(mitt.x, mitt.y + 6 * s)
    ctx.stroke()
    ctx.restore()
  }
  // The wrist stays with the glove
  ctx.strokeStyle = "#f5c5a3"
  ctx.lineWidth = 6 * s
  ctx.beginPath()
  ctx.moveTo(mitt.x, mitt.y + 6 * s)
  ctx.lineTo(mitt.x - 4 * s, mitt.y + 14 * s)
  ctx.stroke()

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

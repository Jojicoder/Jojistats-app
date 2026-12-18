// A base runner on the field view: a small figure that leans and pumps its legs
// the way it is heading, and slides into a base.

export type RunnerPose = "stand" | "run" | "slide"

/** Distance covered (0–1) for time `t`: a quick start, then full speed into the base. */
export function runProgress(t: number) {
  const start = 0.22
  const c = Math.max(0, Math.min(1, t))
  return c < start ? (c * c) / (2 * start * (1 - start / 2)) : (c - start / 2) / (1 - start / 2)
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
) {
  const length = Math.hypot(heading.x, heading.y) || 1
  const ux = heading.x / length
  const uy = heading.y / length
  const skin = "#f5c5a3"
  const phase = covered * 0.42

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
  const head = (hx: number, hy: number) => {
    ctx.fillStyle = skin
    ctx.beginPath()
    ctx.arc(hx, hy, 4.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(hx + ux, hy - 1.2, 4.5, Math.PI, Math.PI * 2)
    ctx.fill()
  }

  if (pose === "slide") {
    // Feet first: body laid back along the ground behind the lead leg
    const side = ux === 0 ? 1 : Math.sign(ux)
    limb(-side, -5, side * 6, -2, side * 13, -1, "#e2e8f0", 3.4)
    limb(-side, -5, side * 4, -8, side * 7, -2, "#e2e8f0", 3.4)
    limb(-side, -5, -side * 5, -8, -side * 8, -11, color, 6.5)
    limb(-side * 6, -10, -side * 3, -15, side, -16, skin, 2.6)
    head(-side * 10, -16)
    ctx.restore()
    return
  }

  const running = pose === "run"
  const lean = running ? 4 : 1
  const bob = running ? Math.abs(Math.cos(phase)) * 2 : 0
  const hipX = 0
  const hipY = -10 - bob
  const neckX = hipX + ux * lean
  const neckY = hipY - 9 + uy * lean * 0.4
  const stride = (offset: number) => {
    if (!running) return { fx: offset === 0 ? -4.5 : 4.5, fy: 0, kx: offset === 0 ? -4 : 4, ky: -5 }
    const s = Math.sin(phase + offset)
    const lift = Math.max(0, Math.cos(phase + offset)) * 5
    const fx = ux * s * 8
    const fy = uy * s * 4 - lift
    return { fx, fy, kx: fx * 0.5 + ux * 2.5, ky: (hipY + fy) / 2 }
  }
  const arm = (offset: number, side: number) => {
    const s = running ? Math.sin(phase + offset) : 0
    limb(neckX + side * 2, neckY + 2, neckX + side * 5 - ux * s * 3, neckY + 6 - uy * s * 2,
      neckX + side * 4 + ux * s * 7, neckY + (running ? 3 : 10) + uy * s * 3, skin, 2.4)
  }

  arm(0, -1)
  const far = stride(0)
  limb(hipX - 1.5, hipY, far.kx, far.ky, far.fx, far.fy, "#cbd5e1", 3.4)
  const near = stride(Math.PI)
  limb(hipX + 1.5, hipY, near.kx, near.ky, near.fx, near.fy, "#f1f5f9", 3.4)
  limb(hipX, hipY, (hipX + neckX) / 2, (hipY + neckY) / 2, neckX, neckY, color, 7)
  ctx.fillStyle = accent
  ctx.fillRect(hipX - 3.2, hipY - 1.6, 6.4, 1.8)
  arm(Math.PI, 1)
  head(neckX + ux, neckY - 4.5)
  ctx.restore()
}

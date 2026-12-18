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
  /** Signed time since arrival, used only for a feet-first slide. */
  afterArrivalMs = 0,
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
  // Jersey sleeve to the elbow, bare forearm to the hand
  const armLimb = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number) => {
    limb(ex, ey, (ex + hx) / 2, (ey + hy) / 2, hx, hy, skin, 2.2)
    limb(sx, sy, (sx + ex) / 2, (sy + ey) / 2, ex, ey, color, 3)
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

  if (pose === "slide" && afterArrivalMs < 720) {
    // Pause on the bag, tuck the trailing leg, then push up over the feet.
    const side = Math.sign(ux) || 1
    const ease = (v: number) => {
      const t = Math.max(0, Math.min(1, v))
      return t * t * (3 - 2 * t)
    }
    const tuck = ease((afterArrivalMs - 90) / 300)
    const rise = ease((afterArrivalMs - 300) / 420)
    const hip = -5 - 5 * rise
    const shoulder = -8 + 10 * tuck + (Math.abs(ux) - 2) * rise
    const top = -11 - 3 * tuck - (5 - uy * 0.4) * rise
    const foot = 13 - 8.5 * tuck
    const armY = top + 1 + rise
    ctx.scale(side, 1)
    // Unfold the far arm from behind the torso as the runner sits up.
    if (tuck > 0) {
      armLimb(shoulder - 2 * side * tuck, armY,
        shoulder - 5 * side * tuck, top + 6 * tuck,
        shoulder - 4 * side * tuck, top + 10 * tuck)
    }
    limb(-1 + 2.5 * rise, hip, 6 + tuck - 3 * rise, -2 - 6 * tuck + 3 * rise,
      foot, -1 + tuck, "#f1f5f9", 3.4)
    limb(-1 - 0.5 * rise, hip, 4 - 8 * tuck, -8 + 3 * rise,
      7 - 11.5 * tuck, -2 + 2 * tuck, "#cbd5e1", 3.4)
    limb(-1 + rise, hip, (shoulder - 1 + rise) / 2, (hip + top) / 2, shoulder, top, color, 6.5 + 0.5 * rise)
    ctx.fillStyle = accent
    ctx.fillRect(-3.2 * tuck, hip - 1.6, 6.4 * tuck, 1.8 * tuck)
    const across = 1 + (side - 1) * tuck
    armLimb(shoulder + 2 * across, armY, shoulder + 5 * across, top - 4 + 10 * tuck,
      shoulder + 9 + (4 * side - 9) * tuck, top - 5 + 15 * tuck)
    ctx.scale(side, 1)
    head(side * (shoulder - 2 + 2 * tuck), top - 5 + 0.5 * rise)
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
  // Arms hang beside the body; running, the elbows stay bent and pump
  const arm = (offset: number, side: number) => {
    const sx = neckX + side * 3.6
    const sy = neckY + 1.5
    if (!running) {
      armLimb(sx, sy, sx + side * 1.6, sy + 4.5, sx + side * 1.8, sy + 9)
      return
    }
    const swing = Math.sin(phase + offset)
    const ex = sx + side * 1.8 - ux * swing * 3.5
    const ey = sy + 4.5 - uy * swing * 2
    armLimb(sx, sy, ex, ey, ex + ux * 4.5 + side * 0.5, ey - 2 + swing * 2.5)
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
  const stride = Math.sin(distance * 0.33)
  const cycle = Math.cos(distance * 0.33)
  const step = Math.sin(Math.PI * (lead + extra))
  const offset = 8 + 10 * lead + 9 * extra + distance
  const hips = -9 + 2 * extra - push * (1 + 2 * Math.abs(stride))
  const shoulder = -1 - extra - push * 4
  const lift = hips - 8 + extra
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
  const limb = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, width: number, fill: string) => {
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.lineTo(cx, cy)
    ctx.lineWidth = width
    ctx.strokeStyle = fill
    ctx.stroke()
  }
  const skin = "#f5c5a3"
  for (let side = -1; side <= 1; side += 2) {
    const foot = side * ((6 + 3 * Math.abs(step)) * (1 - push) + 9 * stride * push)
    const up = 4 * Math.max(0, -side * step) + 6 * push * Math.max(0, side * cycle)
    limb(side * 2, hips, foot * 0.65 - 3 * push, (hips - up) / 2, foot, -up, 3.6, side < 0 ? "#cbd5e1" : "#f1f5f9")
    limb(foot, -up, foot - 1, -up, foot - 2, -up, 2.6, "#0f172a")
  }
  const armAt = (side: number) => {
    const pump = -side * stride * push
    const elbow = shoulder + side * 7 * (1 - push) + 7 * pump
    const wrist = elbow + side * (1 - push) - 4 * push
    limb(shoulder + side * 3, lift + 1, elbow, lift + 6,
      wrist, lift + 10 - push * 6 + pump * 3, 2.7, skin)
  }
  armAt(-1)
  limb(0, hips, shoulder / 2, hips - 4, shoulder, lift, 9, color)
  ctx.fillStyle = "#e2e8f0"
  ctx.fillRect(-3.5, hips, 7, 1.5)
  armAt(1)
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(shoulder - push, lift - 5, 4.4, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(shoulder - push, lift - 6, 5, Math.PI, 2 * Math.PI)
  ctx.fill()
  ctx.fillRect(shoulder - 6 - 2 * push, lift - 6, 9, 1.7)
  ctx.restore()
}

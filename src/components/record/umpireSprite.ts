// The home-plate umpire, seen from behind like the catcher. He only shows his
// upper body at the edge of the frame and signals a call: a raised fist for
// a strike or an out, both arms up for a foul ball, arms swept wide for safe.

export type UmpireCall = "strike" | "foul" | "out" | "safe"

const SHIRT = "#3b4659"
const SHIRT_DARK = "#252d3b"
const SKIN = "#e0b08a"
const CAP = "#0f172a"
const OUTLINE = "#0b1220"

/** How long the umpire stays in view for one call, in ms. */
export const UMPIRE_CALL_MS = 1250

function limb(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, width: number, color: string) {
  ctx.lineCap = "round"
  ctx.strokeStyle = OUTLINE
  ctx.lineWidth = width + 3
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.lineTo(bx, by)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.lineTo(bx, by)
  ctx.stroke()
}

function fist(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = SKIN
  ctx.strokeStyle = OUTLINE
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

/**
 * x/baseY is where his belt line sits; s scales the figure. `t` is the time in
 * ms since the call. Nothing is drawn once the call is over.
 */
export function drawUmpire(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  s: number,
  call: UmpireCall,
  t: number,
  /** On the field he stands on his own legs and fades in and out instead of rising from the bottom edge. */
  standing = false,
) {
  if (t < 0 || t > UMPIRE_CALL_MS) return
  const inT = Math.min(1, t / 160)
  const outT = Math.min(1, Math.max(0, (t - (UMPIRE_CALL_MS - 220)) / 220))
  const slide = standing ? 0 : (1 - inT) * (1 - inT) * 70 * s + outT * outT * 70 * s
  const y = baseY + slide
  // arm raise: quick up, then a pump (strike) or a wave (foul)
  const up = Math.min(1, Math.max(0, (t - 60) / 180)) * (1 - outT)
  const wave = Math.sin(Math.max(0, t - 240) / 95)

  ctx.save()
  if (standing) ctx.globalAlpha = Math.min(inT, 1 - outT)
  const shoulderY = y - 58 * s
  const sx = 21 * s

  if (standing) {
    // legs in slate trousers and black shoes
    for (const side of [-1, 1]) {
      limb(ctx, x + side * 9 * s, shoulderY + 84 * s, x + side * 10 * s, shoulderY + 138 * s, 13 * s, "#475569")
      ctx.fillStyle = CAP
      ctx.beginPath()
      ctx.ellipse(x + side * 10 * s, shoulderY + 141 * s, 8 * s, 4 * s, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // torso
  ctx.fillStyle = SHIRT
  ctx.strokeStyle = OUTLINE
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(x - sx - 4 * s, shoulderY, (sx + 4 * s) * 2, 90 * s, 12 * s)
  ctx.fill()
  ctx.stroke()
  // chest protector line and shirt seam
  ctx.fillStyle = SHIRT_DARK
  ctx.fillRect(x - 2 * s, shoulderY + 6 * s, 4 * s, 70 * s)

  // head: cap and the back of the neck, seen from behind
  ctx.fillStyle = SKIN
  ctx.beginPath()
  ctx.arc(x, shoulderY - 8 * s, 11 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = CAP
  ctx.beginPath()
  ctx.arc(x, shoulderY - 12 * s, 12 * s, Math.PI, 0)
  ctx.fill()
  ctx.fillRect(x - 12 * s, shoulderY - 13 * s, 24 * s, 4 * s)

  const lerp = (a: number, b: number, k: number) => a + (b - a) * k
  const armW = 11 * s
  if (call === "safe") {
    // both arms swept out flat, level with the shoulders
    const sweep = Math.min(1, Math.max(0, (t - 60) / 200)) * (1 - outT)
    for (const side of [-1, 1]) {
      const hand = { x: x + side * lerp(sx, sx + 46 * s, sweep), y: lerp(shoulderY + 48 * s, shoulderY + 8 * s, sweep) }
      const elbow = { x: x + side * lerp(sx, sx + 24 * s, sweep), y: lerp(shoulderY + 26 * s, shoulderY + 7 * s, sweep) }
      limb(ctx, x + side * sx, shoulderY + 6 * s, elbow.x, elbow.y, armW, SHIRT)
      limb(ctx, elbow.x, elbow.y, hand.x, hand.y, armW * 0.9, SHIRT)
      fist(ctx, hand.x, hand.y, 6.5 * s)
    }
  } else if (call === "strike" || call === "out") {
    // left arm rests, right arm bends up into a fist
    limb(ctx, x - sx, shoulderY + 6 * s, x - sx - 4 * s, shoulderY + 40 * s, armW, SHIRT)
    const elbow = { x: lerp(x + sx, x + sx + 16 * s, up), y: lerp(shoulderY + 6 * s, shoulderY + 2 * s, up) }
    const pump = up > 0.9 ? Math.max(0, wave) * 7 * s : 0
    const hand = { x: elbow.x + 2 * s, y: lerp(shoulderY + 40 * s, shoulderY - 34 * s, up) - pump }
    limb(ctx, x + sx, shoulderY + 6 * s, elbow.x, elbow.y, armW, SHIRT)
    limb(ctx, elbow.x, elbow.y, hand.x, hand.y, armW * 0.9, SHIRT)
    fist(ctx, hand.x, hand.y - 3 * s, 6.5 * s)
  } else {
    // both arms thrown up and waved
    for (const side of [-1, 1]) {
      const sway = wave * 8 * s * side
      const elbow = { x: x + side * (sx + lerp(0, 20 * s, up)), y: lerp(shoulderY + 30 * s, shoulderY - 14 * s, up) }
      const hand = { x: x + side * lerp(sx, 38 * s, up) + sway, y: lerp(shoulderY + 44 * s, shoulderY - 62 * s, up) }
      limb(ctx, x + side * sx, shoulderY + 6 * s, elbow.x, elbow.y, armW, SHIRT)
      limb(ctx, elbow.x, elbow.y, hand.x, hand.y, armW * 0.9, SHIRT)
      fist(ctx, hand.x, hand.y - 3 * s, 6.5 * s)
    }
  }
  ctx.restore()
}

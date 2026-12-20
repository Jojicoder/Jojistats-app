import { across, paintBody, reachArm, SHOULDER_HALF, uprightBody, type Body, type V } from "./runnerSprite"

// The home-plate umpire, seen from behind like the catcher. He only shows his
// upper body at the edge of the frame and signals a call: a raised fist for
// a strike or an out, both arms up for a foul ball, arms swept wide for safe.

export type UmpireCall = "strike" | "calledK" | "swingK" | "ball" | "foul" | "out" | "safe"

const SHIRT = "#3b4659"
const SHIRT_DARK = "#252d3b"
const CAP = "#0f172a"

/** How long the umpire stays in view for one call, in ms. */
export const UMPIRE_CALL_MS = 1250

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
  const prep = standing ? 430 : 0
  if (t < -prep || t > UMPIRE_CALL_MS) return
  const watch = standing ? Math.min(1, Math.max(0, (140 - t) / 180)) : 0
  const punch = call === "calledK" || call === "swingK"
  const drive = punch ? Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 45) / 510))) : 0
  x += drive * (call === "calledK" ? 16 : 6) * s
  const inT = Math.min(1, (t + prep) / 160)
  const outT = Math.min(1, Math.max(0, (t - (UMPIRE_CALL_MS - 220)) / 220))
  const slide = standing ? 0 : (1 - inT) * (1 - inT) * 70 * s + outT * outT * 70 * s
  const y = baseY + slide
  // arm raise: quick up, then a pump (strike) or a wave (foul)
  const up = Math.min(1, Math.max(0, (t - 60) / 180)) * (1 - outT)
  const wave = Math.sin(Math.max(0, t - 240) / 95)

  const shoulderY = y - (58 - 13 * watch - 7 * drive) * s
  const unit = 5.2 * s

  // The same jointed body as everyone else, seen from behind: a forward (away from us), b to his right
  const stand = uprightBody(0, "stand", 0)
  const lean = 0.02 + 0.3 * watch
  const hip = stand.hip
  const neck: V = [hip[0] + 9.5 * Math.sin(lean), 0, hip[2] + 9.5 * Math.cos(lean)]
  const head: V = [neck[0] + 5.2 * Math.sin(lean * 0.5) + 0.4, 0, neck[2] + 5.2 * Math.cos(lean * 0.5)]
  const H = neck[2]
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k
  const mixHand = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
  const rest = (side: number): V => [0.6 + 1.5 * watch, side * 4.4, H - 8.2]
  const hands: [V, V] = [rest(-1), rest(1)]
  if (call === "ball" || t < 0) {
    hands[0] = [2, -2.8, H - 8.5]
    hands[1] = [2, 2.8, H - 8.5]
  } else if (call === "safe") {
    // both arms swept out flat, level with the shoulders
    const sweep = clamp01((t - 60) / 200) * (1 - outT)
    for (const k of [0, 1]) {
      const side = k ? 1 : -1
      hands[k] = mixHand(rest(side), [0.4, side * 12.9, H - 1], sweep)
    }
  } else if (call === "strike" || punch || call === "out") {
    // left arm rests, right arm bends up into a fist
    const pump = (call === "out" ? 2.7 : call === "swingK" ? 4.2 : 1) * Math.sin(Math.PI * clamp01((t - 205) / 225))
    const raised: V = [1.2, 5.2 + (call === "calledK" ? 6 * drive : 0), H + 10 - pump - (call === "calledK" ? 6.7 * drive : 0)]
    hands[1] = mixHand(rest(1), raised, up)
  } else {
    // both arms thrown up and waved
    for (const k of [0, 1]) {
      const side = k ? 1 : -1
      hands[k] = mixHand(rest(side), [0.5, side * 7.2 + wave * 1.6 * side, H + 8.5], up)
    }
  }
  const shoulders = [across(neck, SHOULDER_HALF, 0, -1), across(neck, SHOULDER_HALF, 0, 1)]
  const body: Body = {
    ...stand, neck, head,
    hand: hands,
    elbow: [reachArm(shoulders[0], hands[0]), reachArm(shoulders[1], hands[1])],
  }
  ctx.save()
  if (standing) ctx.globalAlpha = Math.min(inT, 1 - outT)
  ctx.translate(x, shoulderY + H * unit)
  ctx.scale(unit, unit)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  paintBody(ctx, body, 0, 0, -1, SHIRT, SHIRT_DARK, { cap: CAP, pants: "#475569", sleeves: true, fist: 1.5, upperOnly: !standing })
  ctx.restore()
}

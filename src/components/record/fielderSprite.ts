import { across, bend, HIP_HALF, paintBody, reachArm, SHOULDER_HALF, type Body, type V } from "./runnerSprite"

type FieldMotion = {
  distance?: number
  cover?: boolean
  tag?: number
  watching?: number
  quick?: boolean
  bare?: boolean
  backhand?: boolean
  crouch?: number
}

/** A fielder faces local +x. Times are milliseconds relative to possession and release. */
export function drawFielder(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  face: number, stride: number, sinceCatch: number, sinceThrow: number,
  kind: "ground" | "fly" | "throw", jersey: string, cap: string, trim: string,
  motion: FieldMotion = {},
) {
  const ramp = (v: number) => Math.min(1, Math.max(0, v))
  const reach = ramp(1 + sinceCatch / 240) * ramp(1 - sinceCatch / 95)
  const set = motion.quick ? 112 : 180
  const wind = ramp(1 + sinceThrow / set) * ramp(-sinceThrow / 55)
  const release = ramp(1 + sinceThrow / 55) * ramp(1 - sinceThrow / 150)
  const follow = ramp(sinceThrow / 150) * ramp(1 - (sinceThrow - 150) / 260)
  const low = kind === "ground" ? reach : 0
  const lift = kind === "fly" ? reach : 0
  const tag = ramp(1 - Math.abs(motion.tag ?? Infinity) / 150)
  const jump = lift * ramp(((motion.distance ?? 0) - 40) / 22)
  const dive = low * ramp(((motion.distance ?? 0) - 42) / 25)
  const bare = motion.bare ? low : 0
  const cross = motion.backhand && !motion.bare ? low : 0
  const crouch = motion.crouch ?? 0
  const watch = motion.watching ?? 0
  const hip = -10 + low * 4 - lift - Math.abs(stride) + 3 * tag + 4 * crouch
  const shoulder = 1 + low * 3 + release * 2 + follow * 4 - wind * 2 + dive * 6 + tag * 4 - watch * 2 + Math.abs(stride) * 2
  const top = hip - 8 + low * 3 + follow * 2 + dive * 4 + tag * 3 + crouch * 2
  const spread = 4 + low * 3 + (wind + release + follow) * 2 + (motion.cover ? 3 : 0)
  const gloveX = shoulder + 5 + reach * 3 - 4 * (release + follow) - 11 * bare - 6 * tag + 3 * cross
  const gloveY = top + 5 + low * 4 - lift * 15 - wind * 6 - dive * 4 + 6 * tag - watch * 4
  const handX = shoulder - 5 - wind * 4 + release * 15 + follow * 10 + low * 9 + bare * 4 - 10 * cross - 2 * stride
  const handY = top + 5 - wind * 12 - release * 16 + follow * 4 + low + bare * 3 - dive * 4 - 2 * Math.abs(stride)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(face * size, size)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2)
  ctx.fillStyle = "#07162c55"
  ctx.fill()
  ctx.translate(0, -7 * jump)

  // The same jointed body as the runners: a forward, b toward the near side, h up. The glove and
  // throwing hand keep the positions worked out above, because the ball follows them.
  const at3 = (a: number, y: number, b = 0): V => [a, b, -y]
  const chest = at3(shoulder, top)
  const turn = 0.45 * wind - 0.4 * (release + follow) + 0.2 * tag
  const hipPoint = at3(0, hip)
  const feet: [V, V] = [
    at3(-spread + stride * 5 - 6 * dive, -Math.max(0, -stride) * 4 - follow * 3 - 5 * dive, -2.6),
    at3(motion.cover ? 7 : spread - stride * 5, motion.cover ? 1 : -Math.max(0, stride) * 4, 2.6),
  ]
  const hands: [V, V] = [at3(gloveX, gloveY, -1.2), at3(handX, handY, 1.2)]
  const hipsAt = [across(hipPoint, HIP_HALF, -turn * 0.5, -1), across(hipPoint, HIP_HALF, -turn * 0.5, 1)]
  const shouldersAt = [across(chest, SHOULDER_HALF, turn, -1), across(chest, SHOULDER_HALF, turn, 1)]
  const body: Body = {
    hip: hipPoint, neck: chest, twist: turn,
    head: at3(shoulder + 1 + 2 * dive - watch * 2, top - 6),
    foot: feet,
    knee: [bend(hipsAt[0], feet[0], 6, 6.3, 1), bend(hipsAt[1], feet[1], 6, 6.3, 1)],
    hand: hands,
    // The elbows hang below the line from shoulder to hand; arms stretch to where the play needs the hand
    elbow: [reachArm(shouldersAt[0], hands[0]), reachArm(shouldersAt[1], hands[1])],
  }
  paintBody(ctx, body, 0, 1, 0, jersey, trim, { cap, mitt: 0, mittTilt: 1.3 * cross })
  if (sinceCatch >= 0 && sinceThrow < 0) {
    const transfer = motion.bare && kind === "ground" ? 1 : ramp(1 + sinceThrow / set)
    ctx.beginPath()
    ctx.arc(gloveX + (handX - gloveX) * transfer, gloveY + (handY - gloveY) * transfer, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = "#fff49d"
    ctx.fill()
  }
  ctx.restore()
  const joint = (dx: number, dy: number) => ({ x: x + face * size * dx, y: y + size * (dy - 7 * jump) })
  return { glove: bare > 0.5 ? joint(handX, handY) : joint(gloveX, gloveY), hand: joint(handX, handY) }
}

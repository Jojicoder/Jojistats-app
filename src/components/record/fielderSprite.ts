import { across, bend, HIP_HALF, paintBody, reachArm, SHOULDER_HALF, uprightBody, type Body, type V } from "./runnerSprite"

type FieldMotion = {
  skin?: string
  distance?: number
  cover?: boolean
  tag?: number
  watching?: number
  /** Pitcher: 0–5 after hits, 6–8 after escaping trouble. */
  dismay?: { kind: number; amount: number }
  quick?: boolean
  bare?: boolean
  backhand?: boolean
  crouch?: number
  /** Stride phase in radians while running; with `run` (0–1) it gives the legs the runners' gait */
  phase?: number
  run?: number
  /** How far he is turned from side-on: toward the camera (up to 1) or away from it (down to -1) */
  depth?: number
}

const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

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
  const dismay = motion.dismay
  const relief = dismay && dismay.kind >= 6
  const reaction = (dismay?.amount ?? 0) * (1 - Math.max(reach, wind, release, follow, tag))
  if (dismay && dismay.amount > 0) {
    const s = reaction
    const toward = (k: 0 | 1, target: V) => { hands[k] = mixV(hands[k], target, s) }
    if (dismay.kind === 1) { toward(0, at3(1, hip - 1, -6)); toward(1, at3(1, hip - 1, 6)) }
    else if (dismay.kind === 2) { toward(0, at3(shoulder + 1, top - 9, -3)); toward(1, at3(shoulder + 1, top - 9, 3)) }
    else if (dismay.kind === 3) toward(1, at3(shoulder + 3, top - 5, 2))
    else if (dismay.kind === 4) { // watch the runner with glove hanging
      toward(0, at3(3, hip + 2, -3)); toward(1, at3(-1, hip, 4))
    } else if (dismay.kind === 5) { // glove against chest
      toward(0, at3(shoulder + 3, top + 1, -2)); toward(1, at3(0, hip, 5))
    } else if (dismay.kind === 6) { // fist up
      toward(1, at3(shoulder + 4, top - 8, 5))
    } else if (dismay.kind === 7) { // slap the glove
      toward(0, at3(7, top, -1)); toward(1, at3(7, top, 1))
    } else if (dismay.kind === 8) { // salute the defense
      toward(0, at3(7, top - 6, -3)); toward(1, at3(-2, hip, 4))
    }
  }
  // The ball is still drawn at gloveX/gloveY while a covering pitcher
  // holds the last throw. Keep the pocket there and react with the free arm.
  if (dismay && sinceCatch >= 0 && sinceThrow < 0) {
    hands[0] = at3(gloveX, gloveY, -1.2)
    if (dismay.kind === 8) hands[1] = mixV(hands[1], at3(6, top - 5, 3), reaction)
  }
  const gaitKnee: (V | undefined)[] = [undefined, undefined]
  const hipsAt = [across(hipPoint, HIP_HALF, -turn * 0.5, -1), across(hipPoint, HIP_HALF, -turn * 0.5, 1)]
  const shouldersAt = [across(chest, SHOULDER_HALF, turn, -1), across(chest, SHOULDER_HALF, turn, 1)]
  // Running: the legs take the runners' stride, in the measure the play leaves them free (not while diving,
  // fielding low, tagging or crouching)
  const gait = (motion.run ?? 0) * (1 - Math.max(low, dive, tag, crouch, wind, release, follow))
  if (gait > 0.01 && motion.phase !== undefined) {
    const stridePose = uprightBody(motion.phase, "run", 99)
    for (const k of [0, 1] as const) {
      const rel = (v: V): V => [hipPoint[0] + v[0] - stridePose.hip[0], v[1], hipPoint[2] + v[2] - stridePose.hip[2]]
      feet[k] = mixV(feet[k], rel(stridePose.foot[k]), gait)
      gaitKnee[k] = rel(stridePose.knee[k])
    }
  }
  const body: Body = {
    hip: hipPoint, neck: chest, twist: turn,
    head: at3(shoulder + 1 + 2 * dive - watch * 2 + (relief ? 1 : -1.5) * reaction, top - 6 + (relief ? -1 : 2) * reaction),
    foot: feet,
    knee: [0, 1].map((k) => {
      const free = bend(hipsAt[k], feet[k], 6, 6.3, 1)
      return gaitKnee[k] ? mixV(free, gaitKnee[k], gait) : free
    }) as [V, V],
    hand: hands,
    // The elbows hang below the line from shoulder to hand; arms stretch to where the play needs the hand
    elbow: [reachArm(shouldersAt[0], hands[0]), reachArm(shouldersAt[1], hands[1])],
  }
  // Turned three quarters like the pitcher, so the front of the uniform and the cap show
  const uy = motion.depth ?? 0, ux = Math.sqrt(1 - uy * uy)
  paintBody(ctx, body, 0, ux, uy, jersey, trim, { cap, pants: cap, mitt: 0, mittTilt: 1.3 * cross, skin: motion.skin,
    detail: motion.depth !== undefined })
  // Where the glove and throwing hand come out once turned
  const gx = gloveX * ux + 1.2 * uy, hx = handX * ux - 1.2 * uy
  if (sinceCatch >= 0 && sinceThrow < 0) {
    const transfer = motion.bare && kind === "ground" ? 1 : ramp(1 + sinceThrow / set)
    ctx.beginPath()
    ctx.arc(gx + (hx - gx) * transfer, gloveY + (handY - gloveY) * transfer, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = "#fff49d"
    ctx.fill()
  }
  ctx.restore()
  const joint = (dx: number, dy: number) => ({ x: x + face * size * dx, y: y + size * (dy - 7 * jump) })
  return { glove: bare > 0.5 ? joint(hx, handY) : joint(gx, gloveY), hand: joint(hx, handY) }
}

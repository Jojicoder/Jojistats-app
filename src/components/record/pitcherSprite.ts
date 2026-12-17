// The pitcher as seen from behind the plate: a small jointed figure posed by
// keyframes. Poses are written for a throwing arm on the +x side and mirrored
// for a right-hander, whose arm is on the viewer's left.

type Point = [number, number]

type Pose = {
  at: number
  hip: Point
  neck: Point
  head: Point
  // T = throwing side, G = glove side
  kneeT: Point; footT: Point
  kneeG: Point; footG: Point
  elbowT: Point; handT: Point
  elbowG: Point; handG: Point
}

/** Point in the delivery (0–1) where the ball leaves the hand. */
export const RELEASE_AT = 0.68

const SET: Omit<Pose, "at"> = {
  hip: [0, 8], neck: [0, -24], head: [0, -41],
  kneeT: [9, 24], footT: [10, 40], kneeG: [-9, 24], footG: [-10, 40],
  elbowT: [18, -9], handT: [4, -12], elbowG: [-18, -9], handG: [-3, -12],
}

const POSES: Pose[] = [
  { at: 0, ...SET },
  // Leg lift
  {
    at: 0.28,
    hip: [3, 8], neck: [4, -25], head: [3, -42],
    kneeT: [8, 24], footT: [9, 40], kneeG: [-7, -3], footG: [-3, 19],
    elbowT: [20, -12], handT: [6, -18], elbowG: [-13, -10], handG: [0, -18],
  },
  // Stride toward the plate, hands breaking
  {
    at: 0.48,
    hip: [1, 13], neck: [2, -18], head: [1, -35],
    kneeT: [13, 28], footT: [13, 40], kneeG: [-14, 29], footG: [-15, 47],
    elbowT: [26, -16], handT: [36, -4], elbowG: [-22, -18], handG: [-33, -24],
  },
  // Front foot down, arm cocked
  {
    at: 0.59,
    hip: [-1, 15], neck: [-1, -17], head: [-2, -34],
    kneeT: [12, 30], footT: [13, 40], kneeG: [-15, 29], footG: [-16, 48],
    elbowT: [29, -24], handT: [31, -46], elbowG: [-25, -10], handG: [-22, -22],
  },
  // Release, high and out in front
  {
    at: RELEASE_AT,
    hip: [-2, 15], neck: [-3, -13], head: [-6, -28],
    kneeT: [10, 30], footT: [13, 39], kneeG: [-15, 29], footG: [-16, 48],
    elbowT: [21, -31], handT: [20, -55], elbowG: [-22, -2], handG: [-12, -8],
  },
  // Arm comes across the body, back leg leaves the rubber
  {
    at: 0.84,
    hip: [-4, 15], neck: [-6, -7], head: [-8, -22],
    kneeT: [13, 22], footT: [20, 27], kneeG: [-16, 30], footG: [-16, 48],
    elbowT: [5, -3], handT: [-15, 9], elbowG: [-24, 2], handG: [-16, -2],
  },
  // Finish
  {
    at: 1,
    hip: [-4, 14], neck: [-4, -10], head: [-5, -26],
    kneeT: [7, 29], footT: [5, 43], kneeG: [-16, 30], footG: [-16, 48],
    elbowT: [3, -3], handT: [-13, 7], elbowG: [-22, 0], handG: [-19, -11],
  },
]

const smooth = (t: number) => t * t * (3 - 2 * t)

function mix(a: Pose, b: Pose, t: number): Pose {
  const out = { at: 0 } as Pose
  for (const key of Object.keys(SET) as (keyof typeof SET)[]) {
    out[key] = [a[key][0] + (b[key][0] - a[key][0]) * t, a[key][1] + (b[key][1] - a[key][1]) * t]
  }
  return out
}

function poseAt(t: number): Pose {
  const next = POSES.findIndex((p) => p.at >= t)
  if (next <= 0) return next === 0 ? POSES[0] : POSES[POSES.length - 1]
  const a = POSES[next - 1]
  const b = POSES[next]
  return mix(a, b, smooth((t - a.at) / (b.at - a.at)))
}

/** Throwing hand at a point in the delivery, in canvas coordinates. */
export function throwingHand(x: number, y: number, scale: number, pitchHand: "L" | "R", t: number) {
  const [hx, hy] = poseAt(t).handT
  return { x: x + hx * scale * (pitchHand === "R" ? -1 : 1), y: y + hy * scale }
}

/**
 * Draws the pitcher `t` of the way through the delivery. `recover` (0–1) eases
 * a finished delivery back into the set position.
 */
export function drawPitcher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pitchHand: "L" | "R",
  t: number,
  recover: number,
  uniformColor = "#1e3a8a",
  uniformSecondaryColor = "#1e293b",
  uniformAccentColor = "#ffffff",
) {
  const pose = recover > 0 ? mix(poseAt(t), POSES[0], smooth(Math.min(1, recover))) : poseAt(t)
  const holdsBall = recover > 0 || t < RELEASE_AT
  const skin = "#f5c5a3"

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(pitchHand === "R" ? -scale : scale, scale)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  const limb = (from: Point, joint: Point, to: Point, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(...from)
    ctx.lineTo(...joint)
    ctx.lineTo(...to)
    ctx.stroke()
  }
  const dot = (at: Point, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(at[0], at[1], rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const { hip, neck, head } = pose
  const shoulderT: Point = [neck[0] + 13, neck[1] + 1]
  const shoulderG: Point = [neck[0] - 13, neck[1] + 1]
  const hipT: Point = [hip[0] + 8, hip[1]]
  const hipG: Point = [hip[0] - 8, hip[1]]

  const leg = (from: Point, knee: Point, foot: Point) => {
    limb(from, knee, foot, uniformSecondaryColor, 10)
    dot([foot[0], foot[1] + 2], 8, 4.5, "#111827")
  }
  const arm = (shoulder: Point, elbow: Point, hand: Point) => {
    limb(shoulder, elbow, elbow, uniformColor, 10)
    limb(elbow, hand, hand, skin, 7.5)
  }
  const throwingArm = () => {
    arm(shoulderT, pose.elbowT, pose.handT)
    dot(pose.handT, 4.5, 4.5, skin)
    if (holdsBall) dot(pose.handT, 4.5, 4.5, "#ffffff")
  }
  // While the arm is drawn back it is behind the body
  const armBehind = recover === 0 && t > 0.34 && t < 0.57

  dot([0, 44], 40, 9, "rgba(0,0,0,0.22)")
  leg(hipT, pose.kneeT, pose.footT)
  if (armBehind) throwingArm()

  ctx.fillStyle = uniformColor
  ctx.strokeStyle = uniformColor
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(...shoulderT)
  ctx.lineTo(...shoulderG)
  ctx.lineTo(...hipG)
  ctx.lineTo(...hipT)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  limb([hipG[0] - 1, hipG[1]], hip, [hipT[0] + 1, hipT[1]], uniformAccentColor, 5)

  leg(hipG, pose.kneeG, pose.footG)

  dot(head, 12, 12.5, skin)
  ctx.fillStyle = uniformSecondaryColor
  ctx.beginPath()
  ctx.roundRect(head[0] - 14, head[1] - 15, 28, 10, [8, 8, 2, 2])
  ctx.fill()
  ctx.fillStyle = uniformAccentColor
  ctx.beginPath()
  ctx.roundRect(head[0] - 4, head[1] - 13, 8, 5, 2)
  ctx.fill()

  arm(shoulderG, pose.elbowG, pose.handG)
  dot(pose.handG, 8, 9.5, "#6b4226")
  if (!armBehind) throwingArm()
  ctx.restore()
}

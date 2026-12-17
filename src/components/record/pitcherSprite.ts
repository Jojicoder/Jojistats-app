// The pitcher as seen from behind the plate: a small jointed figure posed by
// keyframes. Joints are in three dimensions, so the body can turn side-on in
// the windup and rotate toward the plate as it throws. Poses are written for a
// throwing arm on the +x side and mirrored for a right-hander.

type Point = [number, number]
// x: toward the throwing-arm side, y: down, z: toward the plate
type Joint = [number, number, number]

type Pose = {
  at: number
  // How far the shoulders and hips are turned from facing the plate, degrees;
  // positive takes the throwing side away from the plate
  chestTurn: number
  hipTurn: number
  hip: Joint
  neck: Joint
  head: Joint
  // T = throwing side, G = glove side
  kneeT: Joint; footT: Joint
  kneeG: Joint; footG: Joint
  elbowT: Joint; handT: Joint
  elbowG: Joint; handG: Joint
}

/** Point in the delivery (0–1) where the ball leaves the hand. */
export const RELEASE_AT = 0.68

const SET: Omit<Pose, "at"> = {
  chestTurn: 0, hipTurn: 0,
  hip: [0, 8, 0], neck: [0, -24, 0], head: [0, -41, 0],
  kneeT: [9, 24, 0], footT: [10, 40, 0], kneeG: [-9, 24, 0], footG: [-10, 40, 0],
  elbowT: [18, -9, 2], handT: [4, -12, 10], elbowG: [-18, -9, 2], handG: [-3, -12, 10],
}

const POSES: Pose[] = [
  { at: 0, ...SET },
  // Already side-on as the front leg starts up
  {
    at: 0.15,
    chestTurn: 90, hipTurn: 90,
    hip: [0, 8, -2], neck: [0, -25, -2], head: [0, -42, 0],
    kneeT: [3, 24, -5], footT: [0, 40, -5], kneeG: [13, 13, 9], footG: [7, 31, 9],
    elbowT: [17, -9, -13], handT: [13, -17, 2], elbowG: [2, -8, 16], handG: [11, -17, 8],
  },
  // Leg lift, fully side-on
  {
    at: 0.28,
    chestTurn: 90, hipTurn: 90,
    hip: [0, 8, -2], neck: [0, -25, -2], head: [0, -42, 0],
    kneeT: [3, 24, -5], footT: [0, 40, -5], kneeG: [15, -1, 9], footG: [10, 19, 8],
    elbowT: [17, -9, -13], handT: [13, -17, 2], elbowG: [2, -8, 16], handG: [11, -17, 8],
  },
  // Stride toward the plate, hands breaking
  {
    at: 0.48,
    chestTurn: 82, hipTurn: 70,
    hip: [0, 13, 8], neck: [0, -19, 5], head: [0, -36, 7],
    kneeT: [8, 28, -1], footT: [2, 40, -7], kneeG: [-1, 28, 22], footG: [-5, 40, 32],
    elbowT: [2, -14, -34], handT: [1, -28, -42], elbowG: [-17, -19, 22], handG: [-28, -24, 34],
  },
  // Front foot down, arm cocked, hips opening first
  {
    at: 0.59,
    chestTurn: 80, hipTurn: 45,
    hip: [0, 15, 14], neck: [0, -17, 12], head: [-2, -34, 15],
    kneeT: [10, 30, 3], footT: [7, 40, -7], kneeG: [-12, 29, 30], footG: [-12, 40, 36],
    elbowT: [23, -22, -24], handT: [22, -43, -26], elbowG: [-22, -12, 24], handG: [-19, -20, 28],
  },
  // Hips open first; the chest stays closed until just before the release
  {
    at: 0.64,
    chestTurn: 65, hipTurn: 15,
    hip: [-1, 15, 16], neck: [-2, -15, 17], head: [-4, -31, 20],
    kneeT: [9, 30, 6], footT: [9, 40, -5], kneeG: [-13, 29, 30], footG: [-13, 40, 36],
    elbowT: [22, -27, 0], handT: [20, -50, 2], elbowG: [-18, -7, 25], handG: [-10, -14, 30],
  },
  // Release, chest to the plate
  {
    at: RELEASE_AT,
    chestTurn: 8, hipTurn: 0,
    hip: [-1, 15, 17], neck: [-3, -13, 22], head: [-7, -28, 24],
    kneeT: [9, 30, 9], footT: [11, 39, -3], kneeG: [-14, 29, 31], footG: [-14, 40, 36],
    elbowT: [22, -30, 22], handT: [19, -55, 28], elbowG: [-23, -2, 22], handG: [-13, -8, 28],
  },
  // Arm comes across the body, back leg leaves the rubber
  {
    at: 0.84,
    chestTurn: -40, hipTurn: -20,
    hip: [-3, 15, 19], neck: [-6, -8, 28], head: [-8, -23, 30],
    kneeT: [15, 23, 24], footT: [21, 24, 20], kneeG: [-15, 30, 32], footG: [-14, 40, 36],
    elbowT: [3, -2, 36], handT: [-17, 9, 32], elbowG: [-22, 1, 16], handG: [-17, -4, 18],
  },
  // Finish
  {
    at: 1,
    chestTurn: -20, hipTurn: -10,
    hip: [-3, 14, 17], neck: [-4, -10, 22], head: [-5, -26, 24],
    kneeT: [13, 29, 36], footT: [13, 42, 52], kneeG: [-15, 30, 32], footG: [-14, 40, 36],
    elbowT: [6, -3, 33], handT: [-13, 7, 33], elbowG: [-22, 0, 22], handG: [-18, -11, 26],
  },
]

// The camera sits a little above, so nearer the plate reads slightly lower
const project = ([x, y, z]: Joint): Point => [x, y + z * 0.22]

const smooth = (t: number) => t * t * (3 - 2 * t)

function mix(a: Pose, b: Pose, t: number): Pose {
  const lerp = (from: number, to: number) => from + (to - from) * t
  const out = { at: 0 } as Pose
  for (const key of Object.keys(SET) as (keyof typeof SET)[]) {
    if (key === "chestTurn" || key === "hipTurn") out[key] = lerp(a[key], b[key])
    else out[key] = [lerp(a[key][0], b[key][0]), lerp(a[key][1], b[key][1]), lerp(a[key][2], b[key][2])]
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
  const [hx, hy] = project(poseAt(t).handT)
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

  const limb = (from: Joint, joint: Joint, to: Joint, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(...project(from))
    ctx.lineTo(...project(joint))
    ctx.lineTo(...project(to))
    ctx.stroke()
  }
  const dot = (at: Point, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(at[0], at[1], rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const { hip, neck, head } = pose
  // Ends of the shoulder or hip line after turning the body
  const across = (centre: Joint, half: number, turn: number, side: 1 | -1): Joint => {
    const rad = (turn * Math.PI) / 180
    return [centre[0] + side * half * Math.cos(rad), centre[1], centre[2] - side * half * Math.sin(rad)]
  }
  const chest: Joint = [neck[0], neck[1] + 1, neck[2]]
  const shoulderT = across(chest, 13, pose.chestTurn, 1)
  const shoulderG = across(chest, 13, pose.chestTurn, -1)
  const hipT = across(hip, 8, pose.hipTurn, 1)
  const hipG = across(hip, 8, pose.hipTurn, -1)

  const leg = (from: Joint, knee: Joint, foot: Joint) => {
    limb(from, knee, foot, uniformSecondaryColor, 10)
    const [fx, fy] = project(foot)
    dot([fx, fy + 2], 8, 4.5, "#111827")
  }
  const arm = (shoulder: Joint, elbow: Joint, hand: Joint) => {
    limb(shoulder, elbow, elbow, uniformColor, 10)
    limb(elbow, hand, hand, skin, 7.5)
  }
  const torso = () => {
    ctx.fillStyle = uniformColor
    ctx.strokeStyle = uniformColor
    // The thick outline gives the body its depth when it is side-on
    ctx.lineWidth = 15 - 4 * Math.abs(Math.sin((pose.chestTurn * Math.PI) / 180))
    ctx.beginPath()
    ctx.moveTo(...project(shoulderT))
    ctx.lineTo(...project(shoulderG))
    ctx.lineTo(...project(hipG))
    ctx.lineTo(...project(hipT))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Level and never shorter than the body is thick, even side-on
    const belt = Math.max(7, 8 * Math.abs(Math.cos((pose.hipTurn * Math.PI) / 180)) + 3)
    const [wx, wy] = project(hip)
    ctx.fillStyle = uniformAccentColor
    ctx.fillRect(wx - belt, wy - 2.5, belt * 2, 5)
    const turn = (pose.chestTurn * Math.PI) / 180
    const front = (at: Joint): Joint => [at[0] + Math.sin(turn) * 9, at[1], at[2] + Math.cos(turn) * 9]
    const collar = front([chest[0], chest[1] - 2, chest[2]])
    const waist = front([hip[0], hip[1] - 4, hip[2]])
    limb(collar, waist, waist, uniformAccentColor, 2.5)
  }
  const face = () => {
    const [hx, hy] = project(head)
    // The head turns less than the chest: the eyes stay on the plate. +x is
    // the way the chest faces, so the back of the head shows on the -x side.
    const turn = 0.65 * Math.max(0, Math.sin((pose.chestTurn * Math.PI) / 180))
    dot([hx, hy], 12 - turn, 12.5, skin)
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(hx, hy, 12 - turn, 12.5, 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = "#3b2414"
    ctx.fillRect(hx - 13, hy - 13, 13 * turn, 24)
    ctx.restore()
    if (turn > 0.3) dot([hx - 11 + 12 * turn, hy + 1], 2.5 * turn, 4 * turn, "#e0a888")
    ctx.fillStyle = uniformSecondaryColor
    ctx.beginPath()
    ctx.roundRect(hx - 13, hy - 15, 26, 10, [8, 8, 2, 2])
    ctx.fill()
    // The brim swings round with the face
    ctx.beginPath()
    ctx.roundRect(hx - 11 + 14 * turn, hy - 8, 22 - 4 * turn, 4, 2)
    ctx.fill()
    ctx.fillStyle = uniformAccentColor
    ctx.beginPath()
    ctx.roundRect(hx - 4 + 8 * turn, hy - 13, 8 - 3 * turn, 5, 2)
    ctx.fill()
  }
  const depth = (...joints: Joint[]) => joints.reduce((sum, j) => sum + j[2], 0) / joints.length
  const body = depth(shoulderT, shoulderG, hipT, hipG)

  // Far parts first, so whatever is nearer the plate covers them
  const parts: [number, () => void][] = [
    [depth(hipT, pose.kneeT, pose.footT) - 3, () => leg(hipT, pose.kneeT, pose.footT)],
    [depth(hipG, pose.kneeG, pose.footG) - 3, () => leg(hipG, pose.kneeG, pose.footG)],
    [body, torso],
    [body + 1, face],
    [depth(pose.elbowT, pose.handT), () => {
      arm(shoulderT, pose.elbowT, pose.handT)
      dot(project(pose.handT), 4.5, 4.5, holdsBall ? "#ffffff" : skin)
    }],
    [depth(pose.elbowG, pose.handG) + 2, () => {
      arm(shoulderG, pose.elbowG, pose.handG)
      dot(project(pose.handG), 8, 9.5, "#6b4226")
    }],
  ]
  // Unless it is lifted, a leg is drawn under the body; the nearer one last
  if (pose.kneeT[1] > 12) parts[0][0] -= 200
  if (pose.kneeG[1] > 12) parts[1][0] -= 200

  dot([0, 44], 40, 9, "rgba(0,0,0,0.22)")
  for (const [, draw] of parts.sort((a, b) => a[0] - b[0])) draw()
  ctx.restore()
}

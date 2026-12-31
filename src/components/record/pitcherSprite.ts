import { splinePose } from "./spline.ts"
import { SKIN } from "./spriteKit"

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
  kneeT: [9, 24, 0], footT: [6, 40, -6], kneeG: [-9, 24, 0], footG: [-10, 40, 0],
  elbowT: [18, -9, 2], handT: [4, -12, 10], elbowG: [-18, -9, 2], handG: [-3, -12, 10],
}

const POSES: Pose[] = [
  { at: 0, ...SET },
  // Keep the pivot foot planted as the weight shifts onto it.
  {
    at: 0.15,
    chestTurn: 90, hipTurn: 90,
    hip: [5, 7, -3], neck: [5, -26, -3], head: [4, -43, -1],
    kneeT: [7, 23, -6], footT: [6, 40, -6], kneeG: [19, 7, 12], footG: [10, 23, 10],
    elbowT: [5, -9, -13], handT: [5, -17, 2], elbowG: [5, -9, 16], handG: [14, -19, 8],
  },
  // The knee settles near the chest while the hands rise together.
  {
    at: 0.25,
    chestTurn: 90, hipTurn: 90,
    hip: [6, 5, -4], neck: [8, -28, -4], head: [7, -45, -2],
    kneeT: [7, 22, -6], footT: [6, 40, -6], kneeG: [19, -12, 6], footG: [23, 6, 5],
    elbowT: [7, -12, -13], handT: [7, -21, 0], elbowG: [9, -13, 16], handG: [16, -25, 8],
  },
  // Begin the drift toward home before letting the knee fall.
  {
    at: 0.32,
    chestTurn: 90, hipTurn: 90,
    hip: [4, 6, -1], neck: [8, -27, -4], head: [7, -44, -2],
    kneeT: [8, 22, -5], footT: [6, 40, -6], kneeG: [19, -11, 10], footG: [22, 7, 8],
    elbowT: [6, -10, -19], handT: [7, -18, -8], elbowG: [7, -13, 17], handG: [14, -24, 12],
  },
  // Hips lead the descent, with the shoulders trailing the pelvis.
  {
    at: 0.40,
    chestTurn: 90, hipTurn: 83,
    hip: [-1, 12, 5], neck: [6, -23, -1], head: [6, -40, 1],
    kneeT: [10, 26, -3], footT: [6, 40, -6], kneeG: [10, 3, 21], footG: [15, 20, 14],
    elbowT: [3, -8, -25], handT: [5, -14, -32], elbowG: [-6, -13, 21], handG: [-10, -18, 27],
  },
  // Let the front foot reach out as the upper body catches up.
  {
    at: 0.48,
    chestTurn: 82, hipTurn: 70,
    hip: [-3, 15, 8], neck: [0, -19, 5], head: [0, -36, 7],
    kneeT: [10, 28, -1], footT: [6, 40, -7], kneeG: [-4, 21, 28], footG: [-3, 33, 31],
    elbowT: [2, -14, -34], handT: [1, -28, -42], elbowG: [-17, -19, 22], handG: [-28, -24, 34],
  },
  // Front foot down, arm cocked, hips opening first
  {
    at: 0.59,
    chestTurn: 70, hipTurn: 42,
    hip: [0, 15, 14], neck: [0, -17, 12], head: [-2, -34, 15],
    kneeT: [10, 30, 3], footT: [7, 40, -7], kneeG: [-12, 29, 30], footG: [-12, 40, 36],
    elbowT: [23, -22, -24], handT: [22, -43, -26], elbowG: [-22, -12, 24], handG: [-19, -20, 28],
  },
  // Hips open first; the chest stays closed until just before the release
  {
    at: 0.64,
    chestTurn: 39, hipTurn: 15,
    hip: [-1, 15, 16], neck: [-2, -15, 17], head: [-4, -31, 20],
    kneeT: [9, 30, 6], footT: [9, 40, -5], kneeG: [-13, 29, 30], footG: [-13, 40, 36],
    elbowT: [22, -27, 0], handT: [28, -46, -10], elbowG: [-18, -7, 25], handG: [-10, -14, 30],
  },
  // Release, chest to the plate
  {
    at: RELEASE_AT,
    chestTurn: 8, hipTurn: 0,
    hip: [-1, 15, 17], neck: [-3, -13, 22], head: [-7, -28, 24],
    kneeT: [9, 30, 9], footT: [11, 39, -3], kneeG: [-14, 29, 31], footG: [-14, 40, 36],
    elbowT: [22, -30, 22], handT: [19, -50, 30], elbowG: [-23, -2, 22], handG: [-13, -8, 28],
  },
  // Arm comes across the body, back leg leaves the rubber
  {
    at: 0.81,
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
    kneeT: [13, 29, 36], footT: [16, 40, 33], kneeG: [-15, 30, 32], footG: [-14, 40, 36],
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

/** [arm, tempo, kick, stride] as the simulator exports them (see PlayerStyle.h in the engine) */
export type PitchStyle = readonly number[]

/** `react`: how he carries himself after the pitch (0–7 after a strikeout, 8–10 after a walk), and how far into it he is. */
type Delivery = { pitchType: string; velo?: number; stretch: boolean; style?: PitchStyle; awaitingReturn?: boolean; habit?: number; react?: { kind: number; amount: number; ms?: number } }

const mixJoint = (a: Joint, b: Joint, t: number): Joint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Laid over the set position once the delivery is done. */
function withReaction(pose: Pose, react: NonNullable<Delivery["react"]>): Pose {
  const s = react.amount
  if (s <= 0) return pose
  const out: Pose = { ...pose }
  const to = (key: "head" | "elbowT" | "handT" | "elbowG" | "handG", target: Joint) => { out[key] = mixJoint(pose[key], target, s) }
  switch (react.kind) {
    case 0: // fist pump
      to("elbowT", [22, -26, 4]); to("handT", [20, -40, 6])
      break
    case 1: // glove clap
      to("elbowT", [10, -9, 6]); to("handT", [-3, -14, 14])
      to("head", [0, -42, 1])
      break
    case 2: // a roar, arms out and chin up
      to("head", [0, -44, 2])
      to("elbowT", [24, -18, 2]); to("handT", [27, -31, 4])
      to("elbowG", [-24, -18, 2]); to("handG", [-27, -31, 4])
      break
    case 3: // points the glove at the catcher
      to("elbowG", [-14, -14, 12]); to("handG", [-6, -22, 28])
      to("head", [0, -40, 2])
      break
    case 4: // touch the brim, then drop the hand
      to("elbowT", [25, -31, 5]); to("handT", [9, -46, 10])
      to("handG", [-15, -5, 4])
      break
    case 5: // rub the fingers in the glove and look down
      to("elbowT", [17, -7, 4]); to("handT", [-1 + 3 * Math.sin((react.ms ?? 0) / 72), -5, 16])
      to("handG", [-5, -4, 13]); to("head", [-2, -37, 4])
      break
    case 6: { // short nod to the catcher
      const nod = Math.sin(Math.PI * phase(react.ms ?? 0, 700, 1070))
      to("head", [0, -42 + 5 * nod, nod * 4])
      to("elbowG", [-19, -13, 7]); to("handG", [-9, -22, 18])
      to("handT", [15, 4, 4])
      break
    }
    case 7: // look skyward and open the shoulders
      to("head", [-2, -45, -3])
      to("handG", [-21, 5, 4]); to("handT", [19, 5, 4])
      break
    case 8: // hands on hips, head down
      to("head", [0, -38, 3])
      to("elbowT", [27, -8, 0]); to("handT", [13, 5, 3])
      to("elbowG", [-27, -8, 0]); to("handG", [-13, 5, 3])
      break
    case 10: // look away, shake the head once
      to("handT", [21, 5, 0]); to("head", [3 * Math.sin((react.ms ?? 0) / 94), -38, 3])
      out.chestTurn += 24 * s
      break
    case 9: // glove to the face, head back
      to("head", [0, -44, -1])
      to("elbowG", [-14, -22, 8]); to("handG", [-4, -39, 8])
      break
  }
  return out
}

const READY: Pose = {
  at: 1, chestTurn: 0, hipTurn: 0,
  hip: [0, 14, 28], neck: [0, -16, 34], head: [0, -32, 36],
  kneeT: [14, 27, 39], footT: [16, 40, 33], kneeG: [-13, 27, 40], footG: [-14, 40, 36],
  elbowT: [18, -2, 39], handT: [6, 6, 48], elbowG: [-18, -2, 39], handG: [-3, 6, 48],
}

const phase = (t: number, start: number, end: number) =>
  smooth(Math.max(0, Math.min(1, (t - start) / (end - start))))

// The four exported values stay fixed across pitches. A pause at the
// balance point remaps only the lift; stride and release retain their keys.
const heldLift = [
  { at: 0, time: 0 }, { at: 0.22, time: 0.265 }, { at: 0.30, time: 0.265 },
  { at: 0.4, time: 0.4 }, { at: 0.48, time: 0.48 },
]

function armSlot(pose: Pose, radians: number) {
  // Rotate both segments about the same shoulder as drawPitcher. Preserve
  // the elbow bend and depth rather than translating the wrist separately.
  const x = pose.neck[0] + 13 * Math.cos(pose.chestTurn * Math.PI / 180)
  const y = pose.neck[1] + 1
  const c = Math.cos(radians), s = Math.sin(radians)
  for (const joint of [pose.elbowT, pose.handT]) {
    const dx = joint[0] - x, dy = joint[1] - y
    joint[0] = x + dx * c - dy * s
    joint[1] = y + dx * s + dy * c
  }
}

// Keep the ball clock fixed. Vary the acceleration into release and the
// carry of the arm after it, using the same pose for the ball and the sprite.
function poseAt(t: number, delivery?: Delivery) {
  const kind = delivery?.pitchType.toLowerCase()
  const speed = Math.max(-1, Math.min(1, ((delivery?.velo ?? 90) - 90) / 12))
  const snap = speed * 0.32 + (kind === "fastball" ? 0.18 : kind === "changeup" ? 0.22 : 0)
  const [arm = 60, tempoRaw = 0, kick = 50, reach = 50] = delivery?.style ?? []
  const stretch = !!delivery?.stretch
  const windup = !stretch && (arm + 3 * kick + reach) % 5 < 2
  const pause = !stretch && tempoRaw >= 24
  const slot = arm >= 75 ? -0.10 : arm >= 50 ? 0.46 : arm >= 27 ? 1.15 : 1.66
  const wrist = kind === "curveball" || kind === "knuckle curve" ? -0.115 : kind === "slider" ? 0.105
    : kind === "sinker" || kind === "screwball" ? 0.13 : kind === "cutter" ? 0.065 : kind === "changeup" ? 0.04 : 0
  const start = stretch ? 0.13 : 0
  const stride = 0.48
  const eased = t < stride ? stride * Math.max(0, t - start) / (stride - start) : t
  // Tempo only moves the middle of the delivery: a slow pitcher hangs back and then snaps through, a quick
  // one gets going early. Release stays at RELEASE_AT, so the ball and the sound still line up.
  const tempo = tempoRaw / 100
  const base = eased > 0 && eased < RELEASE_AT ? RELEASE_AT * (eased / RELEASE_AT) ** (1 + 0.45 * tempo) : eased
  const timed = pause && base < stride ? splinePose(heldLift, base).time : base
  const delta = timed - RELEASE_AT
  const u = timed + snap * delta * Math.max(0, 1 - Math.abs(delta) / 0.19) ** 2
  const pose = splinePose(POSES, u)
  if (stretch) {
    const hold = 1 - phase(u, 0, 0.16)
    pose.chestTurn += (90 - pose.chestTurn) * 0.58 * hold
    pose.hipTurn += (90 - pose.hipTurn) * 0.61 * hold
    pose.handT[1] -= 6 * hold
    pose.handG[1] -= 6 * hold
    const low = phase(u, 0, 0.22) * (1 - phase(u, 0.32, 0.49))
    pose.kneeG[1] += 21 * low
    pose.footG[1] += 19 * low
    pose.kneeG[0] -= 13 * low
    pose.footG[0] -= 16 * low
  }
  // Lock the pivot until push-off, then brace on the stride foot.
  pose.footT[0] = 6 + (pose.footT[0] - 6) * phase(u, 0.59, RELEASE_AT)
  pose.footG[0] += (-14 - pose.footG[0]) * phase(u, stride, 0.59)
  // How he holds himself in the set, from his own habit number: the glove at the chest, up by the chin
  // or down at the belt, and the head tipped one way. It fades out as the delivery starts.
  if (delivery?.habit !== undefined) {
    const hold = 1 - phase(u, 0, 0.14)
    const glove = delivery.habit % 3
    const tilt = ((delivery.habit >>> 4) % 3) - 1
    if (glove === 1) { // glove up near the chin
      pose.handG[1] -= 9 * hold; pose.elbowG[1] -= 5 * hold; pose.handG[0] += 2 * hold
    } else if (glove === 2) { // hands low at the belt
      pose.handG[1] += 8 * hold; pose.handT[1] += 8 * hold; pose.elbowG[1] += 3 * hold; pose.elbowT[1] += 3 * hold
    }
    pose.head[0] += 2.2 * tilt * hold
    pose.neck[0] += 0.8 * tilt * hold
  }
  if (windup) {
    // Bring the joined hands above the cap, then lower them into the turn.
    const up = phase(u, 0, 0.105) * (1 - phase(u, 0.105, 0.27))
    pose.chestTurn *= 1 - 0.65 * up
    for (const side of ["T", "G"] as const) {
      const sign = side === "T" ? 1 : -1
      const hands: Joint = [pose.neck[0] + sign * 3, pose.head[1] - 19, 5]
      const elbow: Joint = [pose.neck[0] + sign * 20, pose.head[1] - 1, 3]
      const key = `hand${side}` as const
      const joint = `elbow${side}` as const
      pose[key] = mixJoint(pose[key], hands, up)
      pose[joint] = mixJoint(pose[joint], elbow, up)
    }
  }
  const lift = phase(u, 0.08, 0.24) * (1 - phase(u, 0.34, 0.48))
  const height = stretch ? (kick - 50) / 18 : kick >= 65 ? 8 : kick < 45 ? -13 : 0
  pose.kneeG[1] -= height * lift
  pose.footG[1] -= height * lift
  pose.kneeG[0] += height * 0.36 * lift
  pose.footG[0] += height * 0.5 * lift
  const length = ((reach - 50) / 50) * phase(u, 0.45, 0.59)
  pose.footG[2] += length * 6
  pose.kneeG[2] += length * 5
  pose.hip[2] += length * 2
  const drive = phase(u, 0.46, 0.73) * (1 - phase(u, 0.81, 1))
  const effort = kind === "changeup" || kind === "knuckleball" ? -0.8
    : kind === "splitter" || kind === "forkball" ? 0.85 : speed
  pose.neck[1] += effort * drive * 3
  pose.head[1] += effort * drive * 3
  pose.chestTurn -= (kind === "slider" ? 13 : effort * 7) * drive
  pose.footT[1] -= effort * drive * 5
  pose.handT[0] -= effort * phase(u, RELEASE_AT, 0.81) * 5
  const angle = phase(u, 0.46, 0.635) * (1 - phase(u, RELEASE_AT, 0.8))
  if (angle) {
    const bend = phase(50 - arm, 0, 30) * angle
    for (const joint of [pose.head, pose.neck, pose.elbowT, pose.handT]) {
      joint[0] -= 7 * bend
      joint[1] += 8 * bend
    }
    pose.handG[1] += 10 * bend
    pose.elbowG[1] += 6 * bend
    armSlot(pose, angle * (slot + wrist + (60 - arm) * 0.002))
  }
  // The front foot braces as the rear leg swings around. Keep the
  // shoulders and arms together through the finish and into recovery.
  const finish = phase(u, RELEASE_AT, 0.82) * (1 - 0.5 * phase(t, 0.84, 1))
  const drift = reach >= 68 ? -11 : reach < 46 ? 3 : -2
  const fold = reach < 46 ? -10 : kick >= 65 ? 9 : 2
  const out = t > 0.84 ? mix(pose, READY, phase(t, 0.84, 1)) : pose
  for (const joint of [out.neck, out.head, out.elbowG, out.handG, out.elbowT, out.handT]) {
    joint[0] += drift * finish
    joint[1] += fold * finish
  }
  out.hip[0] += drift * finish * 0.45
  out.footT[0] += drift * finish * 1.25
  out.kneeT[0] += drift * finish
  return out
}

function recoverPose(pose: Pose, t: number, delivery?: Delivery) {
  const set = poseAt(0, delivery)
  const out = mix(pose, set, smooth(t))
  // Step back one foot at a time.
  for (const side of ["T", "G"] as const) {
    const step = phase(t, side === "T" ? 0 : 0.45, side === "T" ? 0.55 : 1)
    const leg = mix(pose, set, step)
    out[`foot${side}`] = leg[`foot${side}`]
    out[`knee${side}`] = leg[`knee${side}`]
    out[`foot${side}`][1] -= 7 * Math.sin(Math.PI * step)
  }
  return out
}

/** Throwing hand at a point in the delivery, in canvas coordinates. */
export function throwingHand(x: number, y: number, scale: number, pitchHand: "L" | "R", t: number, delivery?: Delivery) {
  const [hx, hy] = project(poseAt(t, delivery).handT)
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
  delivery?: Delivery,
  skin = SKIN,
) {
  const current = poseAt(t, delivery)
  const settled = recover > 0 ? recoverPose(current, Math.min(1, recover), delivery) : current
  const pose = delivery?.react ? withReaction(settled, delivery.react) : settled
  const holdsBall = !delivery?.awaitingReturn && !delivery?.react?.amount && (recover >= 0.95 || t < RELEASE_AT)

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
    if (turn > 0.3) dot([hx - 11 + 12 * turn, hy + 1], 2.5 * turn, 4 * turn, skin)
    if (turn > 0.3) dot([hx - 11 + 12 * turn, hy + 1], 2.5 * turn, 4 * turn, "rgba(15,23,42,0.14)")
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
  const [gx, gy] = project(pose.handG)
  ctx.restore()
  return { x: x + gx * scale * (pitchHand === "R" ? -1 : 1), y: y + gy * scale }
}

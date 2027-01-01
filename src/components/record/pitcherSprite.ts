import { armSlotOf, type ArmSlot, type MotionQuirk, type PitchForm, type SignQuirk } from "./pitcherProfile.ts"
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
type Delivery = { pitchType: string; velo?: number; stretch: boolean; form?: PitchForm; intro?: number; sign?: SignQuirk; motion?: MotionQuirk; /** Shares of the intro taken by the sign quirk (first) and the slow leg lift (last) */ signShare?: number; liftShare?: number; style?: PitchStyle; awaitingReturn?: boolean; habit?: number; react?: { kind: number; amount: number; ms?: number } }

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
  const [x, y] = shoulder(pose, 1)
  const c = Math.cos(radians), s = Math.sin(radians)
  for (const joint of [pose.elbowT, pose.handT]) {
    const dx = joint[0] - x, dy = joint[1] - y
    joint[0] = x + dx * c - dy * s
    joint[1] = y + dx * s + dy * c
  }
}

// Glove height and lateral offset, extra width, knee flex, forward lean
// and turn. The rubber foot never moves. A pitcher's base survives a switch
// to the stretch, but the hands come together more quickly with men on.
const STANCES = [
  [0, 0, 0, 0, 0, 0],       // square, chest high
  [-8, 1, -3, -1, 0, -7], // tall, under the chin
  [12, -1, 7, 5, 8, 6],    // low, wide base
  [-3, -9, 3, 2, 3, -12],  // glove-side shoulder
  [5, 7, -2, 0, 2, 13],    // tucked over the pivot leg
  [7, -4, 5, 3, 15, 8],    // leaning in for the sign
  [-6, 4, 4, 3, 4, 15],    // closed, hands high
  [2, -6, 9, 4, 6, -15],   // open, weight over the front leg
] as const

function applyHabit(pose: Pose, habit: number, hold: number, sideOn: boolean, waiting = false) {
  if (hold <= 0) return
  const [height, offset, width, bend, lean, turn] = STANCES[habit % STANCES.length]
  const shift = (offset * 0.34 + ((habit >>> 8) % 5 - 2) * 0.65) * hold
  const flex = bend * hold
  const reach = lean * (waiting ? 1 : 0.35) * hold
  const spread = width * hold
  pose.footG[0] -= spread
  pose.kneeG[0] -= spread * 0.65
  pose.kneeT[0] += flex * 0.55
  pose.hip[0] += shift
  pose.hip[1] += flex
  pose.chestTurn += turn * hold
  pose.hipTurn += turn * 0.6 * hold
  for (const joint of [pose.neck, pose.head]) {
    joint[0] += shift
    joint[1] += flex + reach * 0.25
    joint[2] += reach
  }
  pose.head[0] += 1.6 * (((habit >>> 4) % 3) - 1) * hold
  // The throwing arm hangs freely while taking the sign in the stretch.
  const split = waiting && sideOn
  const rise = height * (waiting ? 0.7 : 1) * hold + flex
  const across = offset * hold * (sideOn ? 0.75 : 1)
  for (const side of ["G", "T"] as const) {
    const hand = pose[`hand${side}`]
    const elbow = pose[`elbow${side}`]
    const free = side === "T" && split
    hand[0] += free ? shift : across
    hand[1] += free ? flex : rise
    hand[2] += free ? 0 : reach * 0.55
    elbow[0] += free ? shift : across * 0.58
    elbow[1] += free ? flex : 0.65 * rise + 0.35 * flex
    elbow[2] += reach * 0.34
    if (!split) hand[0] += (side === "G" ? 1 : -1) * 2 * hold
  }
}

// A bump that rises over a..b, holds, and falls over c..d.
const window4 = (t: number, a: number, b: number, c: number, d: number) => phase(t, a, b) * (1 - phase(t, c, d))

// Laid over the waiting stance, `q` 0–1 through the quirk. It starts and ends on the stance itself.
function withSign(pose: Pose, sign: SignQuirk, q: number): Pose {
  const s = window4(q, 0, 0.2, 0.8, 1)
  const out = mix(pose, pose, 0)
  const to = (key: "head" | "neck" | "elbowT" | "handT" | "elbowG" | "handG", target: Joint) => { out[key] = mixJoint(pose[key], target, s) }
  const [hx, hy, hz] = pose.head
  switch (sign) {
    case "behindBack": // bent over to peer in, ball hidden at the small of the back
      to("head", [hx, hy + 9, hz + 12]); to("neck", [pose.neck[0], pose.neck[1] + 6, pose.neck[2] + 8])
      to("elbowT", [21, -1, -12]); to("handT", [2, 5, -14])
      to("elbowG", [-17, 3, 12]); to("handG", [-8, 16, 18])
      break
    case "shake": // no, not that one
      out.head[0] += 6 * Math.sin(q * Math.PI * 5) * s
      break
    case "breath": // shoulders up and let them drop
      for (const joint of [out.neck, out.head, out.elbowT, out.elbowG, out.handT, out.handG]) joint[1] -= 7 * Math.sin(Math.PI * q)
      break
    case "dangle": // lets the arm hang and shakes it loose
      to("elbowT", [23, -6, 0]); to("handT", [24 + 7 * Math.sin(q * Math.PI * 6), 13, 2])
      break
    case "gloveFlap": // works the glove up by his chin
      to("elbowG", [-20, -15, 8]); to("handG", [-8, -30 + 5 * Math.sin(q * Math.PI * 8), 14])
      break
    case "cap": // tugs the brim
      to("elbowT", [25, -30, 6]); to("handT", [hx + 8, hy - 7 + 2 * Math.sin(q * Math.PI * 4), hz + 8])
      break
  }
  return out
}

// Quirks of the leg lift: he goes up on his own time, and the throw starts from there.
const LIFT_AT = 0.29
const isLift = (motion?: MotionQuirk) => motion === "twoStep" || motion === "tornado" || motion === "highKick"

// The part of a delivery that is his own. `q` is how far into the slow leg lift he is, if he is still in it.
function withMotion(pose: Pose, motion: MotionQuirk, u: number, q?: number) {
  const upper = [pose.hip, pose.neck, pose.head, pose.elbowT, pose.handT, pose.elbowG, pose.handG]
  // Held through the lift, then let go as the body starts for the plate.
  const held = q !== undefined ? phase(q, 0.05, 0.45) : 1 - phase(u, LIFT_AT + 0.03, LIFT_AT + 0.2)
  switch (motion) {
    case "twoStep": { // up, almost back to the ground, and up again
      if (q === undefined) break
      const dip = window4(q, 0.36, 0.52, 0.6, 0.76)
      pose.kneeG[1] += 36 * dip; pose.footG[1] += 32 * dip
      for (const joint of [pose.handT, pose.handG, pose.elbowT, pose.elbowG]) joint[1] += 16 * dip
      break
    }
    case "tornado": { // winds right round until his back is to the batter
      pose.chestTurn += 100 * held; pose.hipTurn += 80 * held
      for (const joint of [pose.neck, pose.head]) { joint[0] += 4 * held; joint[1] += 3 * held }
      // Seen from behind, the raised leg is on the glove side: knee out, shin hanging, all behind the body.
      const [x, y] = pose.hip
      pose.kneeG = mixJoint(pose.kneeG, [x + 23, y + 1, -20], held)
      pose.footG = mixJoint(pose.footG, [x + 20, y + 20, -20], held)
      for (const joint of [pose.elbowG, pose.handG, pose.elbowT, pose.handT]) joint[2] -= 24 * held
      break
    }
    case "highKick": { // kicks a straight leg up in front of him
      const [x, y, z] = pose.hip
      pose.kneeG = mixJoint(pose.kneeG, [x + 17, y - 14, z + 8], held)
      pose.footG = mixJoint(pose.footG, [x + 31, y - 26, z + 10], held)
      for (const joint of [pose.neck, pose.head]) joint[0] -= 5 * held
      break
    }
    case "crouch": { // a long, low stride: the hips sink while both legs reach out wide
      const sit = window4(u, 0.08, 0.26, 0.38, 0.5), low = window4(u, 0.42, 0.6, 0.86, 1)
      for (const joint of upper) joint[1] += 5 * sit + 9 * low
      pose.footG[0] -= 11 * low
      pose.footT[0] += 11 * low
      // Each knee sits between hip and foot, only a little outward, so the legs never fold flat.
      const bend = (knee: Joint, foot: Joint, out: number, amount: number): Joint =>
        mixJoint(knee, [(pose.hip[0] + foot[0]) / 2 + out, (pose.hip[1] + foot[1]) / 2, (pose.hip[2] + foot[2]) / 2], amount)
      pose.kneeT = bend(pose.kneeT, pose.footT, 7, Math.max(sit, low))
      pose.kneeG = bend(pose.kneeG, pose.footG, -6, low)
      break
    }
    case "hop": { // hands high at the top, then a skip off the mound with the back leg flying
      const high = window4(u, 0.06, 0.24, 0.34, 0.47)
      for (const joint of [pose.handT, pose.handG]) joint[1] -= 27 * high
      for (const joint of [pose.elbowT, pose.elbowG]) joint[1] -= 15 * high
      const air = Math.sin(Math.PI * phase(u, RELEASE_AT, 0.94)), away = phase(u, RELEASE_AT, 0.9)
      for (const joint of [...upper, pose.kneeT, pose.footT, pose.kneeG, pose.footG]) {
        joint[1] -= 7 * air; joint[0] -= 13 * away
      }
      pose.footT[1] -= 13 * air; pose.kneeT[1] -= 4 * air; pose.footT[0] += 8 * air
      break
    }
  }
}

// The motion before the delivery, `p` 0 (waiting for the sign) to 1 (the delivery's first pose).
function stanceAt(p: number, delivery?: Delivery): Pose {
  const ready = poseAt(0, delivery, 0)
  if (p >= 1) return ready
  const rest = mix({ at: 0, ...SET }, { at: 0, ...SET }, 0)
  if (delivery?.stretch || delivery?.form === "set") {
    // Side-on and bent to read the sign, the ball hand hanging by the hip; then he straightens,
    // brings the hands together and holds.
    rest.chestTurn = 70; rest.hipTurn = 72
    rest.neck = [1, -17, 10]; rest.head = [1, -31, 16]
    rest.elbowT = [17, -2, -10]; rest.handT = [13, 13, -9]
    rest.elbowG = [-16, -3, 8]; rest.handG = [-4, 4, 14]
    if (delivery.habit !== undefined) applyHabit(rest, delivery.habit, 1, true, true)
    // Rise from the hips first, then tuck the ball into the glove and hold.
    const start = 0.10 + ((delivery.habit ?? 0) >>> 12) % 5 * 0.03
    const out = mix(rest, ready, phase(p, start, 0.67))
    const gather = phase(p, start + 0.07, 0.78)
    for (const key of ["elbowT", "handT", "elbowG", "handG"] as const) {
      out[key] = mixJoint(rest[key], ready[key], gather)
    }
    return out
  }
  // Facing the plate, hands at the belt
  rest.elbowT = [18, -5, 2]; rest.handT = [4, 2, 10]
  rest.elbowG = [-18, -5, 2]; rest.handG = [-3, 2, 10]
  if (delivery?.habit !== undefined) applyHabit(rest, delivery.habit, 1, false, true)
  if (delivery?.form !== "windup") {
    const out = mix(rest, ready, phase(p, 0.2, 0.85))
    out.footG[1] -= 5 * Math.sin(Math.PI * phase(p, 0.2, 0.85))
    return out
  }
  // Step back with the glove foot, then swing both hands up over the head.
  const stepped = mix(rest, ready, 0)
  for (const key of ["footG", "kneeG", "hip", "neck", "head"] as const) stepped[key] = [...ready[key]]
  const raise = phase(p, 0.29, 0.92)
  const out = mix(mix(rest, stepped, phase(p, 0.05, 0.4)), ready, raise)
  // Both hands clear the brim in an arc as the weight settles on the rubber.
  const arc = Math.sin(Math.PI * raise)
  const sweep = (((delivery.habit ?? 0) >>> 16) % 3 - 1) * 12 * arc
  for (const joint of [out.handG, out.handT]) { joint[0] += sweep; joint[2] += 11 * arc }
  for (const joint of [out.elbowG, out.elbowT]) { joint[0] += sweep * 0.55; joint[2] += 6 * arc }
  out.footG[1] -= 6 * Math.sin(Math.PI * phase(p, 0.05, 0.4))
  return out
}

// Once the body is bent well over to one side the shoulder line tips with it.
const shoulderTilt = ({ neck, hip }: Pose) => {
  const lean = Math.atan2(neck[0] - hip[0], Math.max(1, hip[1] - neck[1]))
  return Math.sign(lean) * Math.max(0, Math.abs(lean) - 0.25) * 1.25
}

function shoulder(pose: Pose, side: 1 | -1): Joint {
  const rad = (pose.chestTurn * Math.PI) / 180, tilt = shoulderTilt(pose)
  const half = side * 13 * Math.cos(rad)
  return [pose.neck[0] + half * Math.cos(tilt), pose.neck[1] + 1 + half * Math.sin(tilt), pose.neck[2] - side * 13 * Math.sin(rad)]
}

// Where the arm comes through: how far the upper body tips over at the hips toward the throwing
// side (degrees), then the elbow and hand measured from the throwing shoulder.
const SLOTS: Record<ArmSlot, { lean: number; elbow: [number, number]; hand: [number, number] }> = {
  over: { lean: -10, elbow: [6, -19], hand: [4, -39] },
  threeQuarter: { lean: 2, elbow: [16, -12], hand: [27, -29] },
  side: { lean: 22, elbow: [19, 2], hand: [39, 1] },
  under: { lean: 58, elbow: [11, 13], hand: [22, 26] }, // bent right over, the hand near the dirt
}

function throwFrom(pose: Pose, slot: ArmSlot, amount: number) {
  const { lean, elbow, hand } = SLOTS[slot]
  const rad = (lean * amount * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad)
  const [hx, hy] = pose.hip
  const bend = ([x, y, z]: Joint): Joint => [hx + (x - hx) * c - (y - hy) * s, hy + (x - hx) * s + (y - hy) * c, z]
  for (const key of ["neck", "head", "elbowG", "handG", "elbowT", "handT"] as const) pose[key] = bend(pose[key])
  const [x, y] = shoulder(pose, 1)
  pose.elbowT = mixJoint(pose.elbowT, [x + elbow[0], y + elbow[1], pose.elbowT[2]], amount)
  pose.handT = mixJoint(pose.handT, [x + hand[0], y + hand[1], pose.handT[2]], amount)
}

// Keep the ball clock fixed. Vary the acceleration into release and the
// carry of the arm after it, using the same pose for the ball and the sprite.
function poseAt(t: number, delivery?: Delivery, q?: number) {
  const kind = delivery?.pitchType.toLowerCase()
  const speed = Math.max(-1, Math.min(1, ((delivery?.velo ?? 90) - 90) / 12))
  const snap = speed * 0.32 + (kind === "fastball" ? 0.18 : kind === "changeup" ? 0.22 : 0)
  const [arm = 60, tempoRaw = 0, kick = 50, reach = 50] = delivery?.style ?? []
  const stretch = !!delivery?.stretch
  // With the bases empty a set-position pitcher starts side-on too, but keeps his full leg lift.
  const sideOn = stretch || delivery?.form === "set"
  const windup = !sideOn && delivery?.form === "windup"
  const pause = !sideOn && tempoRaw >= 24
  const wrist = kind === "curveball" || kind === "knuckle curve" ? -0.115 : kind === "slider" ? 0.105
    : kind === "sinker" || kind === "screwball" ? 0.13 : kind === "cutter" ? 0.065 : kind === "changeup" ? 0.04 : 0
  const start = sideOn ? 0.13 : 0
  const stride = 0.48
  const eased = t < stride ? stride * Math.max(0, t - start) / (stride - start) : t
  // Tempo only moves the middle of the delivery: a slow pitcher hangs back and then snaps through, a quick
  // one gets going early. Release stays at RELEASE_AT, so the ball and the sound still line up.
  const tempo = tempoRaw / 100
  const base = eased > 0 && eased < RELEASE_AT ? RELEASE_AT * (eased / RELEASE_AT) ** (1 + 0.45 * tempo) : eased
  const timed = pause && base < stride ? splinePose(heldLift, base).time : base
  const delta = timed - RELEASE_AT
  let u = timed + snap * delta * Math.max(0, 1 - Math.abs(delta) / 0.19) ** 2
  // A lift quirk has already done the first part of the delivery; release stays where it was.
  const lifting = isLift(delivery?.motion) && !stretch
  if (lifting) {
    if (q !== undefined) u = LIFT_AT * phase(q, 0, 0.42)
    else if (u < RELEASE_AT) u = LIFT_AT + u * (RELEASE_AT - LIFT_AT) / RELEASE_AT
  }
  const pose = splinePose(POSES, u)
  if (sideOn) {
    const hold = 1 - phase(u, 0, 0.16)
    pose.chestTurn += (90 - pose.chestTurn) * 0.8 * hold
    pose.hipTurn += (90 - pose.hipTurn) * 0.8 * hold
    pose.handT[1] -= 6 * hold
    pose.handG[1] -= 6 * hold
  }
  if (stretch) {
    // Quick to the plate with runners on: the front foot slides instead of climbing.
    const low = phase(u, 0, 0.22) * (1 - phase(u, 0.32, 0.49))
    pose.kneeG[1] += 21 * low
    pose.footG[1] += 19 * low
    pose.kneeG[0] -= 13 * low
    pose.footG[0] -= 16 * low
  }
  // Lock the pivot until push-off, then brace on the stride foot.
  pose.footT[0] = 6 + (pose.footT[0] - 6) * phase(u, 0.59, RELEASE_AT)
  pose.footG[0] += (-14 - pose.footG[0]) * phase(u, stride, 0.59)
  if (delivery?.habit !== undefined) applyHabit(pose, delivery.habit, 1 - phase(u, 0, 0.14), sideOn)
  if (windup) {
    // The joined hands start above the cap and come down into the turn.
    const up = 1 - phase(u, 0.06, 0.27)
    pose.chestTurn *= 1 - 0.65 * up
    const [height, offset, width] = STANCES[(delivery?.habit ?? 0) % STANCES.length]
    const top = pose.head[1] - 22 + height * 0.45
    for (const side of ["T", "G"] as const) {
      const sign = side === "T" ? 1 : -1
      const hands: Joint = [pose.neck[0] + offset + sign * 1.5, top, 5]
      const elbow: Joint = [pose.neck[0] + offset * 0.65 + sign * (18 + width * 0.7),
        top + 19 + width * 0.45, 3]
      const key = `hand${side}` as const
      const joint = `elbow${side}` as const
      pose[key] = mixJoint(pose[key], hands, up)
      pose[joint] = mixJoint(pose[joint], elbow, up)
    }
  }
  if (!sideOn) {
    // The step off the rubber that starts a windup: well back for the full one, to the side otherwise.
    const back = 1 - phase(u, 0, 0.15)
    if (windup) {
      pose.footG[2] -= 16 * back
      pose.footG[0] -= 3 * back
      pose.kneeG[2] -= 8 * back
      for (const joint of [pose.hip, pose.neck, pose.head]) joint[2] -= 4 * back
    } else {
      pose.footG[0] -= 8 * back
      pose.kneeG[0] -= 4 * back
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
  // A submarine pitcher stays down through the finish.
  const angle = phase(u, 0.46, 0.635) * (1 - phase(u, RELEASE_AT, armSlotOf(arm) === "under" ? 0.98 : 0.8))
  if (angle) {
    throwFrom(pose, armSlotOf(arm), angle)
    // The grip and small differences between pitchers of the same slot
    armSlot(pose, angle * (wrist + (60 - arm) * 0.002))
  }
  // The front foot braces as the rear leg swings around. Keep the
  // shoulders and arms together through the finish and into recovery.
  const finish = phase(u, RELEASE_AT, 0.82) * (1 - 0.5 * phase(t, 0.84, 1))
  const drift = reach >= 68 ? -11 : reach < 46 ? 3 : -2
  const fold = reach < 46 ? -10 : kick >= 65 ? 9 : 2
  if (delivery?.motion && (lifting || !isLift(delivery.motion))) withMotion(pose, delivery.motion, u, q)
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
  const set = stanceAt(0, delivery)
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
  // Waiting: first his quirk, if this pitch has one, then the move into the delivery.
  const intro = delivery?.intro ?? 0, share = delivery?.signShare ?? 0
  const lift = delivery?.liftShare ?? 0
  const current = t > 0 ? poseAt(t, delivery)
    : intro < share && delivery?.sign ? withSign(stanceAt(0, delivery), delivery.sign, intro / share)
    : lift && intro > 1 - lift ? poseAt(0, delivery, (intro - (1 - lift)) / lift)
    : stanceAt(Math.max(0, (intro - share) / (1 - share - lift)), delivery)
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
  const shoulderT = shoulder(pose, 1)
  const shoulderG = shoulder(pose, -1)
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
    if (Math.cos(turn) > -0.25) limb(collar, waist, waist, uniformAccentColor, 2.5)
    else { // the number on his back
      ctx.fillStyle = uniformAccentColor
      const [bx, by] = project([(chest[0] + hip[0]) / 2, (chest[1] + hip[1]) / 2 - 1, chest[2]])
      ctx.beginPath()
      ctx.roundRect(bx - 5.5, by - 6, 4, 11, 1.5)
      ctx.roundRect(bx + 1.5, by - 6, 4, 11, 1.5)
      ctx.fill()
    }
  }
  const face = () => {
    const [hx, hy] = project(head)
    // The head turns less than the chest: the eyes stay on the plate. +x is
    // the way the chest faces, so the back of the head shows on the -x side.
    const turn = 0.65 * Math.max(0, Math.sin((pose.chestTurn * Math.PI) / 180))
    if (Math.cos((pose.chestTurn * Math.PI) / 180) < -0.5) {
      dot([hx, hy], 12, 12.5, skin)
      dot([hx, hy - 1], 12, 10.5, "#3b2414")
      ctx.fillStyle = uniformSecondaryColor
      ctx.beginPath()
      ctx.roundRect(hx - 13, hy - 15, 26, 12, [8, 8, 2, 2])
      ctx.fill()
      return
    }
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

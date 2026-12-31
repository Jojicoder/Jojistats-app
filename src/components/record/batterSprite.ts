import type { WalkOff } from "./walkOff"
import type { SwingMotion } from "./swingMotion"
import { splinePose } from "./spline.ts"
import { SKIN } from "./spriteKit"

// The batter as seen from behind the plate: a jointed figure with depth, like
// pitcherSprite. Poses are written for a right-handed batter standing on the
// viewer's left and mirrored for a left-hander.

type Point = [number, number]
// x: toward the plate, y: down, z: toward the pitcher
type Joint = [number, number, number]

type Pose = {
  at: number
  // How far the hips and shoulders have opened toward the pitcher, degrees
  chestTurn: number
  hipTurn: number
  hip: Joint
  neck: Joint
  head: Joint
  // F = front (pitcher side), B = back (catcher side)
  kneeF: Joint; footF: Joint
  kneeB: Joint; footB: Joint
  elbowF: Joint; elbowB: Joint
  hands: Joint
  // Direction the barrel points from the hands
  bat: Joint
  // Above 0.5 the arms have gone round behind the body
  tuck: number
}

/** [stance, crouch, hands, kick, swing, height, bulk] as the simulator exports them (see PlayerStyle.h in the engine) */
export type BatStyle = readonly number[]

const ease = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

/** Where in the swing the bat meets the ball, and where the stride ends. */
export const CONTACT_AT = 0.6
export const LOADED_AT = 0.2

const ENTRY: Joint = [-0.52, -0.65, -0.55]
const EXIT: Joint = [0.5, -0.6, 0.62]

const POSES: Pose[] = [
  // Stance, bat up behind the back shoulder
  {
    at: 0, chestTurn: 0, hipTurn: 0,
    hip: [-2, 7, -1], neck: [2, -21, 0], head: [6, -37, 3],
    kneeF: [4, 23, 13], footF: [1, 40, 17], kneeB: [3, 23, -15], footB: [-1, 40, -17],
    elbowF: [11, -10, 0], elbowB: [-9, -16, -22], hands: [3, -21, -16], bat: [-0.25, -0.93, -0.27], tuck: 0,
  },
  // Load: weight back, front foot out
  {
    at: LOADED_AT, chestTurn: -12, hipTurn: -4,
    hip: [-2, 8, -4], neck: [1, -20, -3], head: [6, -36, 1],
    kneeF: [4, 23, 14], footF: [2, 40, 23], kneeB: [4, 24, -17], footB: [-1, 40, -17],
    elbowF: [8, -12, -4], elbowB: [-11, -18, -24], hands: [0, -23, -21], bat: [-0.3, -0.9, 0.2], tuck: 0,
  },
  // Hips open first, the barrel still above the hands
  {
    at: 0.44, chestTurn: 20, hipTurn: 45,
    hip: [0, 9, 3], neck: [0, -19, -1], head: [5, -35, 2],
    kneeF: [2, 24, 17], footF: [2, 40, 23], kneeB: [6, 26, -10], footB: [-1, 40, -17],
    elbowF: [11, -8, 2], elbowB: [-1, -4, -13], hands: [8, -10, -11], bat: ENTRY, tuck: 0,
  },
  // Contact: the same body as above, arms reaching out with the bat level
  {
    at: CONTACT_AT, chestTurn: 25, hipTurn: 50,
    hip: [1, 9, 4], neck: [0, -19, -1], head: [5, -35, 2],
    kneeF: [1, 24, 18], footF: [2, 40, 23], kneeB: [6, 26, -8], footB: [-1, 40, -17],
    elbowF: [14, -9, 4], elbowB: [6, -3, -9], hands: [19, -8, -3], bat: [0.98, 0.12, 0.15], tuck: 0,
  },
  // Extension out toward the pitcher
  {
    at: 0.76, chestTurn: 28, hipTurn: 55,
    hip: [1, 9, 5], neck: [0, -19, 0], head: [5, -35, 3],
    kneeF: [1, 24, 18], footF: [2, 40, 23], kneeB: [6, 26, -5], footB: [0, 39, -15],
    elbowF: [12, -12, 10], elbowB: [10, -7, 2], hands: [16, -17, 12], bat: EXIT, tuck: 0,
  },
  // Finish: the bat wraps round behind the head
  {
    at: 1, chestTurn: 50, hipTurn: 70,
    hip: [1, 8, 6], neck: [0, -20, 2], head: [5, -36, 4],
    kneeF: [1, 24, 19], footF: [2, 40, 23], kneeB: [5, 25, -2], footB: [1, 37, -13],
    elbowF: [-13, -18, 12], elbowB: [-12, -19, -2], hands: [-19, -28, 6], bat: [-0.84, -0.5, -0.2], tuck: 1,
  },
]

// The camera is straight behind: what is nearer the pitcher sits higher, and
// only a touch toward the plate (perspective, from standing beside it)
const project = ([x, y, z]: Joint): Point => [x + z * 0.08, y - z * 0.22]

// Blend directly between two postures so recovery never replays contact.
function blend(a: Pose, b: Pose, weight: number): Pose {
  return splinePose([{ ...a, at: 0 }, { ...b, at: 1 }], weight)
}

function battingPose(t: number, motion: SwingMotion | undefined, mirror: number, style?: BatStyle) {
  const pose = splinePose(POSES, t)
  if (!motion) return pose
  const { timing, follow, finish, launch, dodge, run, reset, miss, hold, settle, check, pitchHeight } = motion
  if (motion.take) {
    const out = reset ? blend(pose, POSES[0], reset) : pose
    if (style) applyStyle(out, t, reset, style, motion.plant)
    const { duck, retreat, stepBack, stepLift, followBall } = motion
    // Tuck the chin and elbows for high heat. For a low pitch clear the
    // front leg and shift onto the back foot instead of ducking into it.
    const recoil = dodge - 0.6 * retreat
    const bend = 5 * recoil + 7 * duck
    out.head[0] += 1.6 * hold + 2 * check - 22 * recoil - 4 * retreat
    out.head[1] += (1.3 - 2.4 * pitchHeight) * hold + bend + 4 * duck - 3 * pitchHeight * followBall
    out.neck[0] -= 17 * recoil + 6 * retreat
    out.neck[1] += hold + settle + bend
    out.hip[0] -= 7 * dodge + 7 * retreat
    out.hip[1] += 1.4 * hold + bend * 0.55
    out.footF[0] -= 13 * retreat
    out.footF[1] -= 8 * retreat
    out.footF[2] -= 9 * retreat
    out.kneeF[0] -= 9 * retreat + 3 * dodge
    out.kneeF[1] -= 8 * retreat
    out.kneeB[0] -= 4 * dodge
    out.chestTurn += 5 * hold + 10 * check - 28 * recoil
    out.hipTurn += 2 * hold + 4 * check - 13 * dodge
    const shift = 5 * check - 22 * recoil - 6 * retreat
    out.hands[0] += shift
    out.hands[1] += 2.5 * settle + 2 * check + bend - 6 * dodge
    out.elbowB[0] += shift
    out.elbowF[0] += shift - 3 * recoil
    out.elbowB[1] += 2 * settle + bend - 3 * dodge
    out.elbowF[1] += 2 * settle + bend - 7 * dodge
    out.bat[0] += 0.38 * check - 0.22 * recoil
    // For a pitch deep in the box move the base of support with the torso.
    out.footB[0] -= 12 * stepBack
    out.footB[1] -= 4 * stepLift * (1 - retreat)
    out.footF[0] -= 7 * stepBack
    out.kneeB[0] -= 11 * stepBack
    out.kneeF[0] -= 9 * stepBack
    out.hip[0] -= 10 * stepBack
    out.neck[0] -= 12 * stepBack
    out.head[0] -= 12 * stepBack
    out.hands[0] -= 12 * stepBack
    out.elbowF[0] -= 12 * stepBack
    out.elbowB[0] -= 12 * stepBack
    const { glance, gesture } = motion
    out.head[0] -= (gesture === 1 ? 6 : 2) * glance
    out.head[1] += (gesture === 2 ? 3 : -2) * glance
    out.chestTurn -= (gesture === 1 ? 16 : 5) * glance
    out.hands[1] += 4 * glance
    applyStrikeoutReaction(out, motion)
    applyWaggle(out, motion, t)
    return out
  }
  const turn = Math.sin(Math.PI * Math.max(0, (t - LOADED_AT) / (1 - LOADED_AT)))
  pose.hipTurn += timing * turn * 14
  pose.chestTurn += timing * turn * 18
  const wrap = follow * follow
  const short = (1 - finish) * Math.max(0, (follow - 0.4) / 0.6) ** 2
  pose.chestTurn += (miss ? 25 : 12) * wrap - 88 * short
  pose.hipTurn += (miss ? 15 : 5) * wrap - 48 * short
  pose.hands[0] += 60 * short
  pose.hands[1] += 42 * short - 9 * launch * wrap
  pose.elbowF[0] += 32 * short
  pose.elbowB[0] += 38 * short
  pose.elbowF[1] += 22 * short - 5 * launch * follow
  pose.elbowB[1] += 28 * short - 5 * launch * follow
  pose.tuck *= finish ** 2
  pose.bat[0] += 1.8 * short
  pose.bat[1] -= short
  const lean = (miss ? 10 : 4 * timing * (1 - motion.track)) * follow
  pose.head[0] += lean
  pose.neck[0] += lean * 0.8
  pose.footB[1] -= 5 * turn
  pose.kneeB[0] += 5 * turn
  if (run > 0) {
    // First base stays on screen right, even when the stance is mirrored.
    const step = 37 * mirror * run
    const lift = Math.sin(Math.PI * run)
    pose.hip[0] += step
    pose.hip[1] -= 3 * lift
    pose.neck[0] += step * 1.3
    pose.head[0] += step * 1.35
    pose.footB[0] += step * 1.45
    pose.footB[1] -= 16 * lift
    pose.footB[2] += 50 * run
    pose.kneeB[0] += step * 1.45
    pose.kneeB[1] -= 14 * lift
    pose.kneeB[2] += 37 * run
    pose.footF[0] += step * run * 0.62
    pose.footF[1] -= run * run * 10
    pose.kneeF[0] += step * 0.8
    pose.chestTurn += (80 - pose.chestTurn) * run
    pose.elbowF[0] += step
    pose.elbowB[0] += step
    pose.hands[0] += step
  }
  const out = reset ? blend(pose, POSES[0], reset) : pose
  if (style) applyStyle(out, t, reset, style)
  if (motion.foul) {
    // Let the grip pass below the chin as the bat comes off the shoulder.
    const relax = Math.sin(Math.PI * reset)
    out.hands[0] -= 4 * relax
    out.hands[1] += 9 * relax
    out.elbowF[1] += 6 * relax
    out.elbowB[1] += 5 * relax
    out.bat[0] -= 0.18 * relax
    const { grit, gesture } = motion
    if (gesture === 0) { // pull the grip in to reset
      out.hands[1] += 5 * grit
      out.elbowB[1] += 4 * grit
      out.head[1] += 3 * grit
    } else if (gesture === 1) { // roll the front shoulder
      out.chestTurn -= 15 * grit
      out.elbowF[1] -= 5 * grit
      out.bat[0] -= 0.25 * grit
    } else {
      out.head[0] -= 4 * grit
      out.neck[1] -= 2 * grit
      out.elbowB[0] -= 5 * grit
    }
  } else if (motion.homer === 1) {
    out.head[1] -= 2 * motion.celebrate
    out.chestTurn -= 12 * motion.celebrate
  } else if (motion.homer === 3) {
    const breath = Math.sin(Math.PI * motion.celebrate)
    out.neck[1] -= 3 * breath
    out.head[1] -= 2 * breath
    out.hip[0] -= 3 * motion.celebrate
  }
  applyStrikeoutReaction(out, motion)
  applyWaggle(out, motion, t)
  return out
}

/**
 * What each batter does with the bat while he waits, from his name: nothing, a bat waggle,
 * a rock of the shoulders, or a pump of the hands. It fades out as he loads for the pitch.
 */
function applyWaggle(pose: Pose, motion: SwingMotion, t: number) {
  const kind = motion.waggleKind
  const weight = 1 - ease(t / LOADED_AT)
  if (kind <= 0 || weight <= 0) return
  const c = motion.waggleClock
  if (kind === 1) { // waggles the bat over the shoulder
    const w = Math.sin(c / 170) * weight
    pose.bat[0] += 0.11 * w
    pose.bat[2] += 0.08 * w
    pose.hands[1] += 1.2 * w
  } else if (kind === 2) { // rocks from side to side
    const w = Math.sin(c / 330) * weight
    pose.neck[0] += 1.3 * w; pose.head[0] += 1.6 * w; pose.hip[0] -= 1.1 * w
    pose.hands[0] += 1.2 * w
  } else { // pumps the hands
    const w = Math.max(0, Math.sin(c / 240)) * weight
    pose.hands[1] += 3 * w; pose.elbowF[1] += 2 * w; pose.elbowB[1] += 2.5 * w
    pose.bat[0] += 0.07 * w
  }
}

// The back hand may leave the grip once the club has unwound.
function freeHand(motion: SwingMotion) {
  return motion.sulk * (motion.take ? 1 : motion.reset)
}

function applyStrikeoutReaction(pose: Pose, motion: SwingMotion) {
  const s = motion.sulk
  if (s <= 0) return
  const kind = motion.sulkKind
  const w = Math.sin(motion.sulkMs / 85)
  const droop = () => {
    pose.hands[1] += 9 * s
    pose.elbowF[1] += 4 * s
    pose.elbowB[1] += 5 * s
  }
  const batDown = (amount: number) => {
    // Swing down around the grip. Interpolating the two components through
    // zero would make the bat shrink to a dot halfway through the reaction.
    const weight = freeHand(motion)
    const [x, y] = project(pose.bat)
    const a = Math.atan2(y, x)
    const end = -Math.PI - amount * 0.82
    const angle = a + Math.atan2(Math.sin(end - a), Math.cos(end - a)) * weight
    const length = Math.hypot(x, y) * (1 - weight) + 0.96 * weight
    pose.bat[0] = Math.cos(angle) * length - pose.bat[2] * 0.08
    pose.bat[1] = Math.sin(angle) * length + pose.bat[2] * 0.22
  }
  if (kind >= 4) {
    const weight = freeHand(motion)
    if (kind === 4) { // tap the helmet, or turn to the bench and touch the brim
      pose.head[1] += (motion.take ? 1 : 4) * weight
      pose.neck[1] += 2 * weight
      pose.chestTurn -= (motion.take ? 22 : 8) * weight
      droop()
      batDown(1.45)
    } else if (kind === 5) { // shoulder the bat, looking away or shaking the head
      pose.head[0] += (motion.take ? -5 : 3 * w) * weight
      pose.chestTurn -= 16 * weight
      pose.hands[0] += 6 * weight
      pose.hands[1] += 5 * weight
      pose.bat[0] += (-0.97 - pose.bat[0]) * weight
      pose.bat[1] += (-0.2 - pose.bat[1]) * weight
    } else if (kind === 6) { // a hand on the hip
      droop()
      batDown(1.6)
      pose.chestTurn += (motion.take ? -24 : 21) * weight
      pose.head[1] += (motion.take ? -2 : 4) * weight
      pose.elbowB[0] -= 5 * weight
    } else if (motion.take) { // look skyward
      pose.neck[1] -= 2 * weight
      pose.head[1] -= 5 * weight
      pose.elbowF[0] += 7 * weight
      droop()
      batDown(1.3)
    } else { // brief bow, with both feet planted
      const bow = weight * (1 - ease((motion.sulkMs - 920) / 400))
      pose.neck[0] += 8 * bow
      pose.head[0] += 11 * bow
      pose.neck[1] += 4 * bow
      pose.head[1] += 7 * bow
      droop()
      batDown(1.65)
    }
  } else if (!motion.take) {
    // He swung through it
    if (kind === 0) { // head down
      pose.head[1] += 6 * s; pose.head[0] -= 3 * s; pose.neck[1] += 3 * s
      droop(); batDown(1.5)
    } else if (kind === 1) { // shakes his head
      pose.head[0] += 4 * w * s; pose.head[1] += 3 * s
      droop(); batDown(1.1)
    } else if (kind === 2) { // takes it out on the plate
      const slam = Math.max(0, Math.sin(motion.sulkMs / 120)) * s
      pose.hands[1] += 8 * s + 10 * slam; pose.neck[0] += 3 * s; pose.head[0] += 3 * s
      pose.elbowF[1] += 4 * s; pose.elbowB[1] += 6 * s
      batDown(1.7)
    } else { // looks up, lets it out
      pose.head[1] -= 3 * s; pose.neck[1] += 2 * s
      pose.chestTurn -= 8 * s
      droop(); batDown(0.9)
    }
  } else {
    // Rung up looking
    if (kind === 0) { // turns to look at the umpire
      pose.head[0] -= 5 * s; pose.head[2] += 4 * s; pose.neck[0] -= 2 * s
      pose.chestTurn -= 18 * s
      batDown(0.8)
    } else if (kind === 1) { // arms out: what was that
      pose.elbowF[0] += 8 * s; pose.elbowB[0] += 8 * s
      pose.elbowF[1] += 5 * s; pose.elbowB[1] += 5 * s
      pose.hands[1] += 10 * s; pose.hands[0] -= 6 * s
      pose.head[1] -= 1 * s
      batDown(1.2)
    } else if (kind === 2) { // shakes his head
      pose.head[0] += 4 * w * s; pose.head[1] += 2 * s
      droop(); batDown(0.9)
    } else { // bat to the ground, head down
      pose.head[1] += 5 * s; pose.neck[1] += 2 * s
      droop(); batDown(1.4)
    }
  }
}

/**
 * This batter's own stance and swing, laid over the common one. The stance part holds while they wait and
 * comes back after the swing; the leg kick shows in the load; the swing type shows from the turn to the finish.
 */
function applyStyle(pose: Pose, t: number, reset: number, style: BatStyle, planted = 0) {
  const [stance, crouch, hands, kickRaw, swing] = style
  const rest = Math.max(1 - ease((t - LOADED_AT) / 0.24), reset)
  const open = (stance / 100) * rest
  pose.chestTurn += 14 * open
  pose.hipTurn += 10 * open
  pose.footF[0] -= 5 * open
  pose.kneeF[0] -= 3 * open
  const low = ((crouch - 50) / 50) * rest
  pose.hip[1] += 5 * low
  pose.neck[1] += 5 * low
  pose.head[1] += 5 * low
  pose.kneeF[0] += 2 * low
  pose.kneeB[0] += 2 * low
  const high = ((hands - 50) / 50) * rest
  pose.hands[1] -= 6 * high
  pose.elbowB[1] -= 4 * high
  pose.bat[0] -= 0.12 * high
  // The kick: the front leg lifts through the load and is planted again by the turn
  const kick = (1 - reset) * (1 - planted) * (kickRaw - 40) / 60 * ease(t / LOADED_AT) * (1 - ease((t - 0.3) / 0.14))
  pose.footF[1] -= 9 * kick
  pose.kneeF[1] -= 6 * kick
  pose.hip[0] -= 1.5 * kick
  // Swing type: an uppercut drops the hands into the turn, drives the hip and lifts the finish
  const type = (1 - reset) * swing / 100
  const into = Math.max(0, 1 - ((t - 0.52) / 0.24) ** 2)
  const finish = ease((t - 0.7) / 0.3)
  pose.hands[1] += 4 * type * into - 7 * type * finish
  pose.elbowF[1] += 3 * type * into
  pose.elbowB[1] += 3 * type * into
  pose.hip[1] += 2 * type * into
  pose.neck[0] -= 1.5 * type * into
}

/**
 * Draws the batter with their feet around (x, y), `t` of the way through the
 * swing. `aim` is where the ball crosses, in canvas coordinates: the barrel
 * points at it around contact.
 */
export function drawBatter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  batHand: "L" | "R",
  t: number,
  uniformColor = "#1e3a8a",
  accentColor = "#ffffff",
  aim?: { x: number; y: number },
  motion?: SwingMotion,
  style?: BatStyle,
  /** The team's cap colour: the helmet and trousers, the same as the fielders wear. */
  capColor?: string,
  skin = SKIN,
  walk?: WalkOff,
) {
  const mirror = batHand === "L" ? -1 : 1
  const pose = battingPose(t, motion, mirror, style)
  // Spray angles are in field coordinates (+x toward right field). Foul
  // direction is relative to the batter, as in StrikeZoneView.
  const track = motion?.track ?? 0
  const look = (motion?.timing ?? 0) * (motion?.foul ? -0.52 : mirror)
  const elevation = motion?.elevation ?? 0
  const shoulders = motion?.shoulders ?? 0
  pose.head[0] += (look * 6 - 4) * track * (motion?.foul ? 0.55 : 1)
  pose.head[1] -= 4 * elevation * track
  pose.neck[0] += (look * 3 - 1) * shoulders
  pose.neck[1] -= 2 * elevation * shoulders
  pose.chestTurn += (12 - 14 * look) * shoulders
  pose.hipTurn += (5 - 6 * look) * shoulders
  pose.hip[1] -= 1.5 * elevation * shoulders
  // The wrists finish around the shoulder while the eyes stay on the ball.
  pose.hands[1] += 4 * shoulders
  pose.elbowF[0] -= 6 * shoulders
  pose.elbowF[1] += 5 * shoulders
  // Lower the belt slightly without moving the feet or the contact point.
  pose.hip[1] += 2
  pose.kneeF[1] += 1
  pose.kneeB[1] += 1
  const run = motion?.run ?? 0
  const drop = motion?.drop ?? 0
  const pants = capColor ?? "#1f2937"
  // Build: a taller or thicker player. The feet stay on the ground, and the barrel's aim is worked out in the same scale.
  const wide = style ? 0.96 + 0.1 * style[6] / 100 : 1
  const tall = style ? 0.96 + 0.07 * style[5] / 100 : 1
  const originY = y - 40 * scale * tall

  ctx.save()
  if (walk) {
    ctx.globalAlpha *= walk.alpha
    const { turn, target, pivot, direction, swing } = walk
    for (const key of Object.keys(target) as (keyof typeof target)[]) {
      const joint = pose[key]
      for (let i = 0; i < 3; i++) joint[i] += (target[key][i] - joint[i]) * turn
    }
    pose.chestTurn += (direction * (18 - 7 * swing) - pose.chestTurn) * turn + pivot
    pose.hipTurn += (direction * (10 + 5 * swing) - pose.hipTurn) * turn + pivot * 0.72
    pose.tuck *= 1 - turn
    x += walk.x * mirror * scale * wide
  }
  ctx.translate(x, originY)
  ctx.scale(mirror * scale * wide, scale * tall)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  const line = (points: Point[], color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const p of points.slice(1)) ctx.lineTo(...p)
    ctx.stroke()
  }
  const dot = (at: Point, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(at[0], at[1], rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Ends of the shoulder or hip line: front toward the pitcher until it opens
  const across = (centre: Joint, half: number, turn: number, side: 1 | -1): Joint => {
    const rad = (turn * Math.PI) / 180
    return [centre[0] - side * half * Math.sin(rad), centre[1], centre[2] + side * half * Math.cos(rad)]
  }
  const chest: Joint = [pose.neck[0], pose.neck[1] + 1, pose.neck[2]]
  const shoulderF = across(chest, 13, pose.chestTurn, 1)
  const shoulderB = across(chest, 13, pose.chestTurn, -1)
  const hipF = across(pose.hip, 8, pose.hipTurn, 1)
  const hipB = across(pose.hip, 8, pose.hipTurn, -1)

  const leg = (from: Joint, knee: Joint, foot: Joint) => {
    line([project(from), project(knee), project(foot)], pants, 10)
    const [fx, fy] = project(foot)
    const toe = walk ? 2 + 2 * walk.turn * (walk.direction - 1) : 2
    dot([fx + toe, fy + 2], 8, 4.5, "#0b0f19")
  }
  // Both hands follow the same grip until release. The release point is
  // fixed in the box so the runner cannot drag the falling bat along.
  const lower = ease(Math.min(1, drop / 0.35))
  const falling = Math.max(0, (drop - 0.35) / 0.65)
  const release: Point = [-14, -5]
  const arm = (shoulder: Joint, elbow: Joint) => {
    const side = shoulder === shoulderF ? 1 : -1
    const joint = project(elbow)
    const [sx, sy] = project(shoulder)
    const hand: Point = falling ? [...release] : [...grip]
    if (drop) {
      const pump = ease(Math.min(1, falling * 1.6))
      // Opposite elbows drive the first stride instead of lifting together.
      const drive = side * mirror * Math.sin(Math.PI * run)
      joint[0] += (sx - side * 3 - drive * mirror * 4 - joint[0]) * lower
      joint[1] += (sy + 14 - 3 * drive - joint[1]) * lower
      hand[0] += (sx - side * 10 + 4 * mirror - hand[0]) * pump
      hand[1] += (sy + 4 + drive * 4 - hand[1]) * pump
    }
    let detached = 0
    if (motion && side === -1) {
      const reachTo = (target: Point, amount: number) => {
        // Finish a helmet tap or hip gesture before the other hand releases.
        if (walk) amount *= 1 - ease(walk.turn / 0.4)
        detached = amount
        hand[0] += (target[0] - hand[0]) * amount
        hand[1] += (target[1] - hand[1]) * amount
        joint[0] += (sx + (motion.homer === 2 ? 14 : -11) - joint[0]) * amount
        joint[1] += ((hand[1] + sy) / 2 + 5 - joint[1]) * amount
      }
      if (motion.sulkKind === 4) {
        const [hx, hy] = project(pose.head)
        const tap = Math.sin(Math.PI * ease((motion.sulkMs - 480) / 680))
        reachTo([hx - 10, hy - 3 - 5 * tap], freeHand(motion) * (0.55 + 0.45 * tap))
      } else if (motion.sulkKind === 6) {
        const [x, y] = project(pose.hip)
        reachTo([x - 7, y - 3], freeHand(motion))
      } else if (motion.homer === 2) {
        reachTo([sx + 11, sy - 13], motion.celebrate * ease(falling * 2))
      }
    }
    if (walk && side === 1) {
      const free = project(walk.free)
      detached = ease((walk.turn - 0.4) / 0.6)
      hand[0] += (free[0] - hand[0]) * detached
      hand[1] += (free[1] - hand[1]) * detached
    }
    // Share extra reach across both arm segments rather than stretching
    // just the forearm. Preserve the authored bend perpendicular to the arm.
    const vx = hand[0] - sx
    const vy = hand[1] - sy
    const span = Math.hypot(vx, vy)
    if (span > 23) {
      const bend = ((joint[1] - sy) * vx - (joint[0] - sx) * vy) / span
      const weight = Math.min(1, (span - 23) / 10)
      const offset = Math.max(-7, Math.min(7, bend)) / span
      joint[0] += (sx + vx * 0.5 - vy * offset - joint[0]) * weight
      joint[1] += (sy + vy * 0.5 + vx * offset - joint[1]) * weight
    }
    line([project(shoulder), joint], uniformColor, 10)
    line([joint, hand], skin, 7)
    if (detached > 0) dot(hand, 4 * detached, 4 * detached, "#111827")
  }

  // Push the grip out first, then extend both arms through contact.
  // The windows taper to zero at the existing load and extension poses.
  const windowAt = (center: number) => {
    const u = (t - center) / (t < center ? center - 0.44 : 0.76 - center)
    const weight = Math.max(0, 1 - u * u)
    return weight * weight
  }
  const contact = windowAt(CONTACT_AT)
  const reach = windowAt(0.64)
  const targetX = aim ? (aim.x - x) / (mirror * scale * wide) : 0
  const targetY = aim ? (aim.y - originY) / (scale * tall) : 0
  const missOffset = motion?.miss ? (targetY < -15 ? 30 : -28) : 0
  if (contact > 0) {
    const lift = aim ? Math.max(-11, Math.min(6, (targetY + 8) * 0.25)) : 0
    const extension = aim ? Math.max(-12, Math.min(7, (targetX - 90) * 0.22)) * contact : 0
    pose.hands[0] += 4 * contact + 4 * reach + extension
    pose.elbowF[0] += extension * 0.55
    pose.elbowB[0] += extension * 0.65
    pose.hands[1] += lift * contact + 3 * reach
    pose.elbowF[0] += 2 * reach
    pose.elbowF[1] += lift * contact * 0.55
    pose.elbowB[0] += 8 * reach
    pose.elbowB[1] += lift * contact * 0.65 + 3 * contact
  }

  const grip = project(pose.hands)
  const direction = project(pose.bat)
  let dx = direction[0] * 44
  let dy = direction[1] * 44
  if (contact > 0) {
    // Rotate the barrel without collapsing its projection as it crosses the body.
    const entering = t < CONTACT_AT
    const edge = project(entering ? ENTRY : EXIT)
    const edgeAngle = Math.atan2(edge[1], edge[0])
    const toX = targetX - grip[0]
    const toY = targetY + missOffset - grip[1]
    const angleAtBall = aim ? Math.atan2(toY, Math.max(1, toX)) : 0.09
    const lead = (motion?.timing ?? 0) * (entering ? 0.35 : -0.2)
    const angle = edgeAngle + (angleAtBall - edgeAngle) * contact + lead * Math.sin(Math.PI * contact)
    const lag = entering ? 0.29 * windowAt(0.49) : 0
    // The zone is drawn at a larger scale than the player. Match its
    // perspective through impact, then foreshorten as the barrel turns away.
    const barrel = aim ? Math.max(40, Math.hypot(toX, toY) * 1.08) : 44
    const length = 44 * (Math.hypot(...edge) - lag) * (1 - contact) + barrel * contact
    dx = Math.cos(angle) * length
    dy = Math.sin(angle) * length
  }
  // As the barrel wraps behind the batter, its projection shortens in depth.
  dx *= 1 - 0.2 * ease((t - 0.76) / 0.24)
  if (drop) {
    grip[0] += (release[0] - grip[0]) * lower
    grip[1] += (release[1] - grip[1]) * lower
    dx += (-33 - dx) * lower
    dy += (10 - dy) * lower
    if (falling && motion?.homer === 0) {
      // One rigid bat rotates outwards from the same grip as a normal drop.
      const arc = 4 * falling * (1 - falling)
      grip[0] -= 13 * falling
      grip[1] += (37 - release[1]) * falling ** 2 - 18 * arc
      const angle = Math.PI - Math.atan2(10, 33) * (1 - falling) + 1.1 * arc
      dx = Math.cos(angle) * Math.hypot(33, 10)
      dy = Math.sin(angle) * Math.hypot(33, 10)
    } else {
      grip[0] -= 6 * falling
      grip[1] += (37 - release[1]) * falling ** 2
      dy = Math.min(dy, 37 - grip[1])
      if (falling) dx = -Math.sqrt(33 ** 2 + 10 ** 2 - dy ** 2)
    }
  }
  if (walk) {
    // Rotate around the same projected grip as the near hand, never through a zero-length bat.
    const start = Math.atan2(dy, dx)
    const trail = Math.atan2(Math.sin(walk.batTilt), -walk.direction * Math.cos(walk.batTilt))
    // Unwind a high follow-through on the outside of the shoulder.
    let arc = Math.atan2(Math.sin(trail - start), Math.cos(trail - start))
    if (start < -Math.PI / 2 && arc > 0) arc -= 2 * Math.PI
    const angle = start + arc * walk.turn
    const length = Math.hypot(dx, dy) * (1 - walk.turn) + 43 * walk.turn
    dx = length * Math.cos(angle)
    dy = Math.min(37 - grip[1], length * Math.sin(angle))
  }
  const along = (k: number): Point => [grip[0] + dx * k, grip[1] + dy * k]
  const bat = () => {
    line([along(-0.08), along(0.3)], "#2b1d0e", 4)
    line([along(0.3), along(0.6)], "#c99a52", 4.5)
    line([along(0.6), along(1)], "#c99a52", 6.5)
    if (!falling) dot(grip, 4.5, 4.5, "#111827")
  }

  dot([run * mirror * 37, 40], 34, 8, "rgba(0,0,0,0.3)")
  // The front leg is farther from the camera than the back one
  leg(hipF, pose.kneeF, pose.footF)
  leg(hipB, pose.kneeB, pose.footB)

  const tucked = pose.tuck > 0.25 && lower < 0.25
  const behind = !tucked && (pose.hands[2] - chest[2]) > 4
  if (behind) bat()
  if (tucked) arm(shoulderB, pose.elbowB)

  if (!tucked && walk && walk.turn >= 0.5) arm(shoulderF, pose.elbowF)
  const torso = [shoulderF, shoulderB, hipB, hipF].map(project)
  ctx.fillStyle = uniformColor
  ctx.beginPath()
  ctx.moveTo(...torso[0])
  for (const p of torso.slice(1)) ctx.lineTo(...p)
  ctx.closePath()
  ctx.fill()
  line([...torso, torso[0]], uniformColor, 13)
  line([project(hipB), project(hipF)], accentColor, 4)

  // Keep the lead forearm connected to the grip, behind the helmet.
  if (tucked) {
    arm(shoulderF, pose.elbowF)
    bat()
  }

  // Turn the brim behind the crown when looking up the middle. As the
  // batter accelerates both handednesses turn toward first (screen right).
  const [hx, hy] = project(pose.head)
  const turnAway = motion ? (motion.sulkKind === 4 || motion.sulkKind === 5 || (motion.take && [0, 6].includes(motion.sulkKind))
    ? freeHand(motion) * (motion.take ? 1.7 : 0.85) : 0) + (motion.gesture === 1 ? motion.glance * 1.45 : 0) : 0
  const initialFacing = 1 - turnAway + (look - 1) * track + (mirror - 1) * ease(run)
  const facing = walk ? initialFacing + (walk.facing - initialFacing) * walk.turn : initialFacing
  const back = 1 - Math.abs(facing)
  const tilt = elevation * track + (motion?.take ? motion.hold * (motion.pitchHeight * 0.42 - 0.26) - 0.68 * motion.duck : 0)
  const chin = motion ? ((motion.take && motion.sulkKind === 7) || (!motion.take && motion.sulkKind === 3)
    ? 4 : -2) * motion.sulk + (motion.gesture === 0 ? 4 * motion.glance : 0) : 0
  const brimY = hy - 2 - 5 * tilt - 3 * back - chin * (1 - (walk?.turn ?? 0)) + 4 * (walk?.nod ?? 0)
  dot([hx, hy], 11, 11.5, skin)
  const helmet = capColor ?? uniformColor
  dot([hx + (9 + 2 * track) * facing, brimY], 6, 2.6, helmet)
  dot([hx - facing, hy - 4 + 2.6 * back + 1.5 * tilt], 12.5, 10 + back, helmet)
  dot([hx - facing, hy + 1 + 2 * back], 3, 4, helmet)

  // Both arms stay in view: the front one reaches back across to the grip
  if (!tucked) {
    if (!walk || walk.turn < 0.5) arm(shoulderF, pose.elbowF)
    arm(shoulderB, pose.elbowB)
  }
  if (!behind && !tucked) bat()
  ctx.restore()
}

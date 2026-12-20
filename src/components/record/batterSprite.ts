import type { SwingMotion } from "./swingMotion"
import { splinePose } from "./spline.ts"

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
  // The spline endpoints are shared keyframes. Never modify them in place.
  const key = splinePose(POSES, t)
  const pose = t <= 0 || t >= 1 ? structuredClone(key) : key
  if (!motion) return pose
  const { timing, follow, finish, launch, react, dodge, run, reset, miss, hold, settle } = motion
  const turn = Math.sin(Math.PI * Math.max(0, (t - LOADED_AT) / (1 - LOADED_AT)))
  pose.hipTurn += timing * turn * 14
  pose.chestTurn += timing * turn * 18
  pose.head[0] += react * 3 - dodge * 21
  pose.neck[0] -= dodge * 13
  pose.hip[0] -= dodge * 6
  pose.head[1] += dodge * 6 + react * 2
  pose.hands[0] -= dodge * 12
  pose.hands[1] -= dodge * 8
  pose.elbowF[0] -= dodge * 10
  pose.elbowB[0] -= dodge * 10
  pose.bat[0] -= dodge * 0.5
  pose.hands[0] += motion.check * 7
  pose.elbowB[0] += motion.check * 5
  pose.bat[0] += motion.check * 1.04
  pose.bat[1] -= motion.check * 0.14
  // Taking a pitch: sink a little and turn the chest toward the mitt, hands quiet
  pose.hip[1] += 2.5 * hold
  pose.neck[1] += 2.5 * hold
  pose.head[1] += 2.5 * hold
  pose.head[0] += 3 * hold
  pose.chestTurn += 7 * hold
  pose.hipTurn += 3 * hold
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
  const lean = (miss ? 10 : 4 * timing) * follow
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
  // After the call the shoulders and bat settle a touch, and the head dips
  out.neck[1] += 2.5 * settle
  out.head[1] += 3 * settle
  out.head[0] -= 2 * settle
  out.hands[1] += 5 * settle
  out.elbowF[1] += 3 * settle
  out.elbowB[1] += 3 * settle
  return out
}

/**
 * This batter's own stance and swing, laid over the common one. The stance part holds while they wait and
 * comes back after the swing; the leg kick shows in the load; the swing type shows from the turn to the finish.
 */
function applyStyle(pose: Pose, t: number, reset: number, style: BatStyle) {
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
  const kick = (kickRaw - 40) / 60 * ease(t / LOADED_AT) * (1 - ease((t - 0.3) / 0.14))
  pose.footF[1] -= 9 * kick
  pose.kneeF[1] -= 6 * kick
  pose.hip[0] -= 1.5 * kick
  // Swing type: an uppercut drops the hands into the turn, drives the hip and lifts the finish
  const type = swing / 100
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
) {
  const mirror = batHand === "L" ? -1 : 1
  const pose = battingPose(t, motion, mirror, style)
  const run = motion?.run ?? 0
  const drop = motion?.drop ?? 0
  const skin = "#f5c5a3"
  const pants = "#1f2937"
  // Build: a taller or thicker player. The feet stay on the ground, and the barrel's aim is worked out in the same scale.
  const wide = style ? 0.93 + 0.14 * style[6] / 100 : 1
  const tall = style ? 0.94 + 0.1 * style[5] / 100 : 1
  const originY = y - 40 * scale * tall

  ctx.save()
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
    dot([fx + 2, fy + 2], 8, 4.5, "#0b0f19")
  }
  const arm = (shoulder: Joint, elbow: Joint) => {
    const side = shoulder === shoulderF ? 1 : -1
    const joint = project(elbow)
    const hand = project(pose.hands)
    if (drop) {
      const [sx, sy] = project(shoulder)
      joint[0] += (sx + side * mirror * 12 - joint[0]) * drop
      joint[1] += (sy + 15 - joint[1]) * drop
      hand[0] += (sx + side * mirror * 22 - hand[0]) * drop
      hand[1] += (sy + 6 - hand[1]) * drop
    }
    // Share extra reach across both arm segments rather than stretching
    // just the forearm. Preserve the authored bend perpendicular to the arm.
    const [sx, sy] = project(shoulder)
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
    const barrel = aim ? Math.max(40, Math.min(155, Math.hypot(toX, toY) * 1.08)) : 44
    const length = 44 * (Math.hypot(...edge) - lag) * (1 - contact) + barrel * contact
    dx = Math.cos(angle) * length
    dy = Math.sin(angle) * length
  }
  // The hands come down first; the bat leaves them once the arms are low.
  const thrown = Math.max(0, Math.min(1, (drop - 0.35) / 0.65))
  if (thrown) {
    // The bat is let go, tossed a little up and away, spins, and lands flat behind the box.
    const toss = Math.sin(Math.PI * thrown)
    grip[0] += (-30 * mirror - grip[0]) * thrown
    grip[1] += (39 - grip[1]) * thrown * thrown - 16 * toss
    const angle = Math.atan2(dy, dx)
    const ground = mirror === 1 ? -Math.PI : 0
    const spin = -mirror * 1.5 * toss
    dx = Math.cos(angle + (ground - angle) * thrown + spin) * 44
    dy = Math.sin(angle + (ground - angle) * thrown + spin) * 44
  }
  const along = (k: number): Point => [grip[0] + dx * k, grip[1] + dy * k]
  const bat = () => {
    line([along(-0.08), along(0.3)], "#2b1d0e", 4)
    line([along(0.3), along(0.6)], "#c99a52", 4.5)
    line([along(0.6), along(1)], "#c99a52", 6.5)
    if (drop < 0.1) dot(grip, 4.5, 4.5, "#111827")
  }

  dot([run * mirror * 37, 40], 34, 8, "rgba(0,0,0,0.3)")
  // The front leg is farther from the camera than the back one
  leg(hipF, pose.kneeF, pose.footF)
  leg(hipB, pose.kneeB, pose.footB)

  const tucked = pose.tuck > 0.5 && drop < 0.15
  const behind = !tucked && (pose.hands[2] - chest[2]) > 4
  if (behind) bat()
  if (tucked) {
    arm(shoulderF, pose.elbowF)
    arm(shoulderB, pose.elbowB)
  }

  const torso = [shoulderF, shoulderB, hipB, hipF].map(project)
  ctx.fillStyle = uniformColor
  ctx.beginPath()
  ctx.moveTo(...torso[0])
  for (const p of torso.slice(1)) ctx.lineTo(...p)
  ctx.closePath()
  ctx.fill()
  line([...torso, torso[0]], uniformColor, 13)
  line([project(hipB), project(hipF)], accentColor, 4)

  // Head from behind, helmet with the brim toward the pitcher
  const [hx, hy] = project(pose.head)
  dot([hx, hy], 11, 11.5, skin)
  dot([hx - 1, hy - 4], 12.5, 10, uniformColor)
  dot([hx + 9, hy - 2], 6, 2.6, uniformColor)
  dot([hx - 1, hy + 1], 3, 4, uniformColor)

  // Both arms stay in view: the front one reaches back across to the grip
  if (!tucked) {
    arm(shoulderF, pose.elbowF)
    arm(shoulderB, pose.elbowB)
  }
  if (!behind) bat()
  ctx.restore()
}

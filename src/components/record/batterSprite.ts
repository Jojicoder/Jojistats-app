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

const poseAt = (t: number) => splinePose(POSES, t)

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
) {
  const pose = poseAt(t)
  const mirror = batHand === "L" ? -1 : 1
  const skin = "#f5c5a3"
  const pants = "#1f2937"
  const originY = y - 40 * scale

  ctx.save()
  ctx.translate(x, originY)
  ctx.scale(mirror * scale, scale)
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
    line([project(shoulder), project(elbow)], uniformColor, 10)
    line([project(elbow), project(pose.hands)], skin, 7)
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
  const targetX = aim ? (aim.x - x) / (mirror * scale) : 0
  const targetY = aim ? (aim.y - originY) / scale : 0
  if (contact > 0) {
    const lift = aim ? Math.max(-11, Math.min(6, (targetY + 8) * 0.25)) : 0
    pose.hands[0] += 5 * contact + 5 * reach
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
    const angleAtBall = aim ? Math.atan2(targetY - grip[1], Math.max(1, targetX - grip[0])) : 0.09
    const angle = edgeAngle + (angleAtBall - edgeAngle) * contact
    const lag = entering ? 0.29 * windowAt(0.49) : 0
    const length = 44 * ((Math.hypot(...edge) - lag) * (1 - contact) + contact)
    dx = Math.cos(angle) * length
    dy = Math.sin(angle) * length
  }
  const along = (k: number): Point => [grip[0] + dx * k, grip[1] + dy * k]
  const bat = () => {
    line([along(-0.08), along(0.3)], "#2b1d0e", 4)
    line([along(0.3), along(0.6)], "#c99a52", 4.5)
    line([along(0.6), along(1)], "#c99a52", 6.5)
    dot(grip, 4.5, 4.5, "#111827")
  }

  dot([0, 40], 34, 8, "rgba(0,0,0,0.3)")
  // The front leg is farther from the camera than the back one
  leg(hipF, pose.kneeF, pose.footF)
  leg(hipB, pose.kneeB, pose.footB)

  const tucked = pose.tuck > 0.5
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

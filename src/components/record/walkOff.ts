// Time since strike three, in normal-speed milliseconds.
export const TURN_AT = 500
export const EXIT_AT = 3680
// Delay after the reaction, step duration (ms), stride in batter units and arm swing.
export const departures = {
  brisk:    [355, 425, 30, 1.13],
  slumped:  [520, 555, 27, 0.55],
  glance:   [505, 480, 29, 0.85],
  shake:    [430, 480, 28, 0.82],
  brim:     [455, 510, 29, 0.92],
  hip:      [485, 525, 28, 0.70],
  sky:      [555, 475, 29, 0.95],
  shoulder: [420, 470, 30, 1.05],
} as const
export type Departure = keyof typeof departures
const styles = Object.keys(departures) as Departure[]

// Independent of the initial reaction. A replay always uses the same departure.
export function pickDeparture(choice: number, swung: boolean): Departure {
  const style = styles[(choice >>> 12) % styles.length]
  return swung && style === "glance" ? "shake" : style
}

// Cycle speed and step length together, leaving the gesture and game clocks alone.
export const walkingSpeeds = {
  slow:    [580, 25],
  easy:    [535, 27],
  normal:  [495, 29],
  quick:   [455, 30],
  fast:    [415, 31],
} as const
type WalkingSpeed = keyof typeof walkingSpeeds
const paceChoices: WalkingSpeed[] = ["slow", "easy", "easy", "normal", "normal", "normal", "quick", "quick", "fast"]

export function pickWalkingSpeed(choice: number): WalkingSpeed {
  return paceChoices[(choice >>> 20) % paceChoices.length]
}

type Joint = [number, number, number]
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

/** Coordinates are local to the batter, before left-handed mirroring. */
export function walkOff(ms: number, direction: number, style: Departure, speed: WalkingSpeed = "normal") {
  const [turnMs, baseMs, baseStride, armSwing] = departures[style]
  const [paceMs, paceStride] = walkingSpeeds[speed]
  // Preserve a little of each pose's character without turning a fast walk into a run.
  const stepMs = paceMs + (baseMs - 495) * 0.3
  const stride = paceStride + (baseStride - 29) * 0.3
  const elapsed = ms - TURN_AT
  const turn = smooth(elapsed / turnMs)
  const walking = Math.max(0, elapsed - turnMs)
  const steps = walking / stepMs
  const gesture = (start: number, hold: number, end: number) =>
    smooth(walking / start) * (1 - smooth((walking - hold) / (end - hold)))
  const look = style === "glance" ? gesture(330, 620, 1040) : 0
  const shake = style === "shake" ? gesture(180, 760, 1160) * Math.sin(walking / 90) : 0
  const slump = style === "slumped" ? 1 : 0
  const liftChin = style === "sky" ? 1 - smooth((walking - 350) / 610) : 0
  const nod = smooth(elapsed / 240) * (1 - 0.7 * smooth(walking / 600))
    + turn * (0.85 * slump - 2.25 * liftChin - 0.65 * look - (style === "brisk" ? 0.32 : 0))
  const facing = direction * (1 - 1.85 * look - 0.82 * Math.abs(shake))
  const shoulder = style === "shoulder" ? smooth(walking / 620) : 0
  // Accelerate through the first step, then travel one stride per beat.
  const distance = stride * (steps < 1 ? steps * steps / 2 : steps - 0.5)
  const beat = Math.floor(steps)
  const t = steps - beat
  const lift = Math.sin(Math.PI * t) ** 2
  // The arm opposite the leading foot swings forward.
  const swing = -Math.cos(Math.PI * steps) * smooth(steps) * armSwing
  const x = direction * distance
  const hipY = 7 - 2 * lift
  const leg = (front: boolean) => {
    // Ground positions stay constant until this foot lifts again.
    const moving = (beat % 2 === 0) === front
    const start = Math.max(0, beat - 1) * stride
    const ground = moving ? start + ((beat + 1) * stride - start) * smooth(t) : beat * stride
    const reach = ground - distance
    const up = moving ? lift : 0
    const z = front ? 8 : -8
    const foot: Joint = [direction * reach - 0.08 * z, 40 - 5 * up, z]
    const bend = 2 + 7 * up + 1.5 * lift
    const knee: Joint = [foot[0] / 2 + direction * bend, (hipY + foot[1]) / 2, z]
    return { foot, knee }
  }
  const front = leg(true), back = leg(false)
  const bob = hipY - 6 + slump * 2
  const target = {
    hip: [0, hipY, 0], neck: [direction * (4 + 4 * slump), -22 + bob, 0],
    head: [direction * (7 + 3 * nod + 3 * slump - 6 * look + 2.6 * shake), -38 + bob + 4 * nod, 0],
    footF: front.foot, kneeF: front.knee, footB: back.foot, kneeB: back.knee,
    elbowF: [direction * (4 - 6 * swing), -8 + bob, 11],
    elbowB: [direction * (-3 + 2 * swing), -8 + bob, -11],
    hands: [direction * (1 + 4 * swing), 6 + bob - swing * swing, -11],
  } satisfies Record<string, Joint>
  const free: Joint = [direction * (10 - 12 * swing), 4 + bob - 3 * swing * swing, 11]
  // Raise the bat after the turn. The grip and forearm follow the same arc.
  target.hands[0] += direction * (13 - 4 * swing) * shoulder
  target.hands[1] -= 22 * shoulder
  target.elbowB[0] += direction * 6 * shoulder
  target.elbowB[1] += 5 * shoulder
  const batTilt = 0.57 - 0.05 * swing + 0.17 * slump - 0.87 * shoulder
  const brim = style === "brim" ? gesture(360, 545, 910) : 0
  const hip = style === "hip" ? gesture(250, 990, 1370) : 0
  const reach = brim + hip
  if (reach > 0) {
    const handX = brim ? target.head[0] + direction * 10 : direction * 8
    const handY = brim ? target.head[1] + 4 : hipY - 2
    free[0] += (handX - free[0]) * reach
    free[1] += (handY - free[1]) * reach
    target.elbowF[0] += (direction * (brim ? 22 : -14) - target.elbowF[0]) * reach
    target.elbowF[1] += ((brim ? -15 : -10) + bob - target.elbowF[1]) * reach
  }
  return {
    x, target, free, turn, direction, nod, swing, facing, batTilt,
    pivot: 55 * Math.sin(Math.PI * turn) * (direction < 0 ? 1 : 0),
    alpha: 1 - smooth((ms - (EXIT_AT - 570)) / 570),
  }
}
export type WalkOff = ReturnType<typeof walkOff>

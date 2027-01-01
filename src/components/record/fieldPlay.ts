import { parkFor, type FencePost, fenceDistance, type Ballpark } from "./ballparks.ts"
export { fenceDistance } from "./ballparks.ts"

// Where the ball and the fielder go on a ball in play. Kept free of drawing code
// so it can be checked against every recorded play.

export type Point = { x: number; y: number; z?: number }

export const FIELDER_SPOTS: Record<string, Point> = {
  P: { x: 0, y: 60.5 },
  C: { x: 0, y: -8 },
  "1B": { x: 72, y: 86 },
  "2B": { x: 54, y: 142 },
  SS: { x: -54, y: 142 },
  "3B": { x: -72, y: 86 },
  LF: { x: -150, y: 255 },
  CF: { x: 0, y: 315 },
  RF: { x: 150, y: 255 },
}

const radius = (p: Point) => Math.hypot(p.x, p.y)
const angleOf = (p: Point) => Math.atan2(p.x, p.y)
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const toward = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 0 })

export type PlayKind = "homer" | "caught" | "hit" | "ground"

export function playKind(result: string): PlayKind {
  const r = result.toLowerCase()
  if (r.includes("home run")) return "homer"
  if (r.includes("flies out") || r.includes("infield fly")) return "caught"
  if (r.startsWith("hits a") || r.includes("beats out")) return "hit"
  // outs on the ground, errors, fielder's choices and bunts
  return "ground"
}

/** A ball caught in the air is never a grounder, however low it was hit. */
export function isGrounder(result: string, launchAngle: number) {
  const kind = playKind(result)
  if (kind === "caught" || kind === "homer") return false
  return result.toLowerCase().includes("ground") || launchAngle <= 8
}

/** The farthest a fielder is shown running to a ball in the air. */
export const MAX_CATCH_RUN_FT = 70
export const MAX_WALL_RUN_FT = 110
const WALL_REACH_FT = 15 // a hit coming down this close to the fence is shown striking it
const REBOUND_FT = 34
const FIELDER_RUN_FT_PER_S = 40
/** A grounder is drawn leaving its first bounce at most this much faster than it was hit. */
const ROLL_SPEED_FACTOR = 1.25
const ROLL_MAX_MS = 2400

/** Length of a ball's path, height included. */
export function pathLengthFt(path: Point[]) {
  let len = 0
  for (let i = 1; i < path.length; i++) {
    len += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, (path[i].z ?? 0) - (path[i - 1].z ?? 0))
  }
  return len
}

/**
 * How long the ball is in the air (or on its first hop). A fielder who has a long way to run
 * to a fly ball gets the time to run it. Shared by the drawing and by the replay clock.
 */
export function airDuration(grounder: boolean, pathFt: number, catchRunFt = 0) {
  const flight = Math.min(grounder ? 900 : 1800, Math.max(520, pathFt * (grounder ? 4.2 : 3.5)))
  return Math.max(flight, Math.min(2200, (catchRunFt / FIELDER_RUN_FT_PER_S) * 1000))
}

/**
 * How long a ground ball rolls on to the fielder. It slows down as it goes (ease-out, which
 * starts at twice the average speed), so the time is set by the speed it left the bat at.
 */
export function rollDuration(rollFt: number, exitVeloMph: number) {
  if (rollFt <= 1) return 0
  const startFtPerS = Math.max(30, exitVeloMph) * 1.467 * ROLL_SPEED_FACTOR
  return Math.min(ROLL_MAX_MS, Math.max(300, ((2 * rollFt) / startFtPerS) * 1000))
}

/** A fly ball off the glove, a grounder juggled, or one that gets by. */
export type ErrorKind = "drop" | "bobble" | "through"

/** How long after the first touch the ball is finally picked up. */
export const ERROR_MS: Record<ErrorKind, number> = { drop: 1000, bobble: 850, through: 1500 }

export type FieldPlan = {
  kind: PlayKind
  /** Path through the air (or first hop), ending where the ball comes down. */
  air: Point[]
  land: Point
  /** Where a ball on the ground is picked up; null when it is caught or leaves the park. */
  pickup: Point | null
  fielder: string
  /** Height (ft) at which a hit struck the outfield fence; absent when it didn't. */
  wallHeightFt?: number
  /** A misplay on a "reaches on error": the fielder gets to `at` but only holds the ball at `fielderTo`. */
  error?: { kind: ErrorKind; at: Point }
  /** An error made with the arm: he picks it up cleanly and then throws it past first. */
  overthrow?: boolean
  /** Where that fielder ends up. */
  fielderTo: Point
  /** How far a ball in the air takes the fielder from his position. */
  catchRunFt: number
  /** How far a ball on the ground rolls before it is picked up. */
  rollFt: number
}

export function planPlay(traj: Point[], result: string, fielderCode?: string, venue?: string, fence?: FencePost[], overthrow?: boolean): FieldPlan {
  const plan = planShape(traj, result, fielderCode, parkFor(venue, fence), overthrow)
  return {
    ...plan,
    catchRunFt: plan.kind === "caught" ? gap(FIELDER_SPOTS[plan.fielder], plan.land) : 0,
    rollFt: plan.pickup ? gap(plan.land, plan.pickup) : 0,
  }
}

type Shape = Omit<FieldPlan, "catchRunFt" | "rollFt">

function planShape(traj: Point[], result: string, fielderCode?: string, park?: Ballpark, overthrow?: boolean): Shape {
  const kind = playKind(result)
  const end = traj[traj.length - 1]

  // Fit the path to the drawn park: homers clear the fence, everything else stays inside
  const limit = fenceDistance(angleOf(end), park)
  const distance = Math.max(1, radius(end))
  const fit = kind === "homer" ? Math.max(1, (limit + 30) / distance) : Math.min(1, (limit - 6) / distance)
  let air: Point[] = traj.map((p) => ({ x: p.x * fit, y: p.y * fit, z: p.z }))
  let land = air[air.length - 1]

  const fielder = fielderCode && FIELDER_SPOTS[fielderCode]
    ? fielderCode
    : Object.keys(FIELDER_SPOTS).reduce((best, code) =>
        gap(FIELDER_SPOTS[code], land) < gap(FIELDER_SPOTS[best], land) ? code : best)
  const start = FIELDER_SPOTS[fielder]

  if (kind === "homer") {
    // the fielder can only drift back to the wall
    const wall = toward({ x: 0, y: 0 }, land, (limit - 12) / Math.max(1, radius(land)))
    return { kind, air, land, pickup: null, fielder, fielderTo: toward(start, wall, 0.85) }
  }

  if (kind === "caught") {
    // The record can name a fielder who could not have reached where the ball came down.
    // He stays the one who catches it (the box score says so); the whole hit is turned and
    // shortened toward him, keeping its arc, until it comes down within his reach.
    const run = gap(start, land)
    // An outfielder going back on a ball at the wall is shown running all the way to it.
    const atWall = ["LF", "CF", "RF"].includes(fielder) && limit - radius(land) <= 20
    const maxRun = atWall ? MAX_WALL_RUN_FT : MAX_CATCH_RUN_FT
    if (run > maxRun) {
      const spot = toward(land, start, (run - maxRun) / run)
      const scale = radius(spot) / Math.max(1, radius(land))
      const turn = angleOf(spot) - angleOf(land)
      air = air.map((p) => {
        const r = radius(p) * scale
        const a = angleOf(p) + turn
        return { x: r * Math.sin(a), y: r * Math.cos(a), z: p.z }
      })
      land = air[air.length - 1]
    }
    return { kind, air, land, pickup: null, fielder, fielderTo: land }
  }

  if (/error/i.test(result)) {
    const seed = Math.abs(Math.round(end.x * 7 + end.y * 13))
    const outfield = ["LF", "CF", "RF"].includes(fielder)
    const within = (p: Point) => toward({ x: 0, y: 0 }, p, Math.min(1, (limit - 6) / Math.max(1, radius(p))))
    const side = seed % 2 ? 1 : -1
    if (traj.some((p) => (p.z ?? 0) > 25)) {
      // He gets under it, and it pops out of the glove
      const loose = within({ x: land.x + side * 13, y: land.y - 9 })
      return { kind, air, land, pickup: null, fielder, fielderTo: loose, error: { kind: "drop", at: land } }
    }
    const reach = Math.max(1, radius(land))
    const spot = toward({ x: 0, y: 0 }, land, Math.min(limit - 30, Math.max(reach, radius(start) * 0.94)) / reach)
    const at = toward(spot, start, 0.25)
    // Only an infielder with a throw across to first can throw it away
    if (overthrow && ["P", "C", "2B", "3B", "SS"].includes(fielder))
      return { kind, air, land, pickup: at, fielder, fielderTo: at, overthrow: true }
    const miss = outfield || seed % 3 === 0 ? "through" : "bobble"
    // Through him it carries on along its line; juggled, it drops just beside him
    const loose = within(miss === "through"
      ? toward({ x: 0, y: 0 }, at, 1 + (outfield ? 60 : 48) / Math.max(1, radius(at)))
      : { x: at.x + side * 11, y: at.y - 7 })
    return { kind, air, land, pickup: at, fielder, fielderTo: loose, error: { kind: miss, at } }
  }

  // A ball in the air that carries to the wall strikes it and comes back onto the field
  const carried = kind === "hit" && ["LF", "CF", "RF"].includes(fielder) && distance >= limit - WALL_REACH_FT &&
    traj.some((p) => (p.z ?? 0) > 12)
  if (carried) {
    const degrees = angleOf(end) * 180 / Math.PI
    const height = park?.fence?.findLast((post) => post[0] <= degrees)?.[2] ?? park?.height ?? 8
    const stretch = (limit - 1) / distance
    // Where it was when it got that far, kept on the face of the wall
    const crossing = traj.find((p) => radius(p) >= limit - 1)?.z ?? end.z ?? 0
    const strike = Math.max(3, Math.min(height - 1.5, crossing))
    air = traj.map((p, i) => ({
      x: p.x * stretch, y: p.y * stretch,
      z: Math.max(0, (p.z ?? 0) + (strike - (end.z ?? 0)) * (i / (traj.length - 1)) ** 2),
    }))
    land = air[air.length - 1]
    const off = toward({ x: 0, y: 0 }, land, (limit - REBOUND_FT) / Math.max(1, radius(land)))
    const pickup = toward(off, start, 0.15)
    return { kind, air, land, pickup, fielder, fielderTo: pickup, wallHeightFt: strike }
  }

  // On the ground: the ball keeps rolling on its line until the fielder gets it
  const battery = fielder === "P" || fielder === "C"
  if (battery && gap(start, land) < 45) return { kind, air, land, pickup: land, fielder, fielderTo: land }

  const reach = radius(land)
  const depth = Math.min(limit - 4, Math.max(reach + (kind === "hit" ? 30 : 0), radius(start) * 0.92))
  const onLine = toward({ x: 0, y: 0 }, land, depth / Math.max(1, reach))
  let pickup = toward(onLine, start, 0.3)
  // never back toward home, so a hit is always seen to drop before it is picked up
  if (radius(pickup) < reach + (kind === "hit" ? 20 : 0)) pickup = onLine
  return { kind, air, land, pickup, fielder, fielderTo: pickup }
}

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

/** Fence distance from home at an angle from center field: 400 ft, 330 down the lines. */
export function fenceDistance(angle: number) {
  return 400 - 70 * Math.min(1, Math.abs(angle) / (Math.PI / 4)) ** 2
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

export type FieldPlan = {
  kind: PlayKind
  /** Path through the air (or first hop), ending where the ball comes down. */
  air: Point[]
  land: Point
  /** Where a ball on the ground is picked up; null when it is caught or leaves the park. */
  pickup: Point | null
  fielder: string
  /** Where that fielder ends up. */
  fielderTo: Point
}

export function planPlay(traj: Point[], result: string, fielderCode?: string): FieldPlan {
  const kind = playKind(result)
  const end = traj[traj.length - 1]

  // Fit the path to the drawn park: homers clear the fence, everything else stays inside
  const limit = fenceDistance(angleOf(end))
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
    // The record can name a fielder far from a low liner's first landing spot:
    // draw it as a liner caught on the way there
    if (gap(start, land) > 150) {
      const spot = toward(start, land, 40 / gap(start, land))
      air = [{ x: 0, y: 0, z: 3 }, { ...toward({ x: 0, y: 0 }, spot, 0.5), z: 16 }, { ...spot, z: 6 }]
      land = air[air.length - 1]
    }
    return { kind, air, land, pickup: null, fielder, fielderTo: land }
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

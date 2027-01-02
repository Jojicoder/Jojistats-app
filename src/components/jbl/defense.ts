import type { FencePost } from "../record/ballparks.ts"
import { FIELDER_SPOTS, planPlay, playKind, type Point } from "../record/fieldPlay.ts"

// The engine's fallback when nobody in the order plays a position (DefenseSetup.cpp)
const FALLBACK_SLOT = { C: 7, "1B": 2, "2B": 5, "3B": 4, SS: 3, LF: 1, CF: 0, RF: 6 }

/**
 * Rebuilds the eight spots for files that carry no defensive alignment: each goes to the first
 * man in the order who plays it. Older box scores leave some positions out, so the empty spots
 * are then filled without putting one man in two places.
 */
export function alignment(lineup: string[], positions: Map<string, string | undefined>): Partial<Record<string, string>> {
  const spots: Partial<Record<string, string>> = {}
  const codes = Object.keys(FALLBACK_SLOT) as (keyof typeof FALLBACK_SLOT)[]
  for (const code of codes) spots[code] = lineup.find(name => positions.get(name) === code)
  const taken = () => new Set(Object.values(spots))
  for (const code of codes) {
    if (spots[code]) continue
    const slot = lineup[FALLBACK_SLOT[code]]
    spots[code] = taken().has(slot) ? lineup.find(name => !taken().has(name)) : slot
  }
  return spots
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Numeric positions follow FieldPosition in PlayResolutionEngine.h.
const positions = ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"]
type Spots = Partial<Record<string, string>>
type Contact = { traj: number[][]; la: number }

export function placeRecordedFielder(spots: Spots, name: string | undefined, hit: Contact,
  result: string, venue?: string, fence?: FencePost[], fielderId?: number, explicit = false, natural?: string): Spots {
  if (!name) return spots
  let code = Object.keys(spots).find(key => spots[key] === name)
  const recorded = positions[fielderId ?? -1]
  // A substitution may not be in the starting eight. Prefer the exported
  // position, even when that player's natural position is different.
  if (recorded) {
    if (code === recorded) return spots
    if (!code) return { ...spots, [recorded]: name }
    return { ...spots, [recorded]: name, [code]: spots[recorded] }
  }
  if (!hit.traj.length) return spots
  const raw = hit.traj.map(([x, y, z]) => ({ x, y, z }))
  // Some legacy lineups already list the substitute, even before the
  // starter's last play. Restore only the credited player for this event.
  if (!code) {
    code = natural && positions.includes(natural) ? natural : planPlay(raw, result, undefined, venue, fence).fielder
    spots = { ...spots, [code]: name }
  }
  if (explicit || code === "P" || code === "C") return spots
  const kind = playKind(result)
  if (kind === "homer") return spots
  const end = raw[raw.length - 1]
  // A recorded fly out may already be pulled toward the wrong fielder by
  // planPlay. For other balls compare the first touch, including the roll.
  const plan = planPlay(raw, result, code, venue, fence)
  const target = kind === "caught" ? end : plan.error?.at ?? plan.fielderTo
  const run = gap(FIELDER_SPOTS[code], target)
  const deep = Math.hypot(end.x, end.y) >= 200
  if (kind === "caught" && (!deep || run <= 180)) return spots
  if (run <= 95) return spots

  // In legacy games a reserve infielder can inherit an outfield slot.
  // Using that slot's roll depth would turn even a short groundout into
  // an outfield hit. Compare infielders at the point it crosses the dirt.
  const ground = hit.la <= 8 || /ground/i.test(result)
  const short = ground && Math.hypot(end.x, end.y) < 125
  const outfielder = code.endsWith("F")
  const infield = short && (!outfielder || kind === "ground" || end.x * FIELDER_SPOTS[code].x < 0)
  const depth = Math.max(1, Math.hypot(end.x, end.y))
  const at = infield ? { x: end.x * 115 / depth, y: end.y * 115 / depth } : target
  const candidates = positions.slice(2).filter(k => spots[k] && (!infield || !k.endsWith("F")))
  if (!candidates.length) return spots
  const distance = (k: string) => gap(FIELDER_SPOTS[k], at)
  const nearest = candidates.reduce((a, b) => distance(a) <= distance(b) ? a : b)
  // A center fielder shading into the gap can handle the ball from
  // his own position. fieldTimeline moves the outfield together.
  if (code === "CF" && nearest.endsWith("F") && run < 175 && kind === "hit") return spots
  if (nearest === code || distance(code) - distance(nearest) <= (kind === "caught" ? 100 : 50)) return spots
  return { ...spots, [nearest]: name, [code]: spots[nearest] }
}

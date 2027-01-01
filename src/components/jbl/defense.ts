import { FIELDER_SPOTS, type Point } from "../record/fieldPlay.ts"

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

/**
 * The record names who fielded the ball. When the rebuilt alignment has him so far from a deep
 * ball that another spot is plainly where he was, trade places with whoever is standing there.
 */
export function placeRecordedFielder(spots: Partial<Record<string, string>>, name: string | undefined, landing?: Point) {
  const code = Object.keys(spots).find(key => spots[key] === name)
  if (!name || !code || !landing || code === "P" || Math.hypot(landing.x, landing.y) < 200) return spots
  const nearest = Object.keys(FIELDER_SPOTS).filter(key => key !== "P" && key !== "C")
    .reduce((a, b) => gap(FIELDER_SPOTS[b], landing) < gap(FIELDER_SPOTS[a], landing) ? b : a)
  const far = gap(FIELDER_SPOTS[code], landing)
  if (far <= 180 || far - gap(FIELDER_SPOTS[nearest], landing) <= 100) return spots
  return { ...spots, [nearest]: name, [code]: spots[nearest] }
}

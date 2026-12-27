import type { GameEvent } from "./types"

const BASES = ["home", "first", "second", "third"] as const
const reach = (base: (typeof BASES)[number]) => (base === "home" ? 4 : BASES.indexOf(base))

/**
 * 2026 game files can record advances the bases never allowed, so two things are put right here:
 * - an advance from the base a runner held before a steal or a wild pitch, which draws him twice.
 *   The bases on the pitch before the play say where he actually was, so the advance starts there.
 * - a runner who goes by the man ahead of him (first to home while the runner from second stops at
 *   third). He stops on the base behind that man.
 */
export function fixRunnerAdvances(events: GameEvent[]): GameEvent[] {
  return events.map((event, index) => {
    if (event.type !== "play") return event
    const pitch = events[index - 1]
    const bases = pitch?.type === "pitch" ? pitch.bases : undefined
    let changed = false

    const moved = event.runnerAdvances.map((advance) => {
      if (!bases || advance.from === "home" || bases[advance.from] === advance.runner) return advance
      const from = BASES.slice(1).find((base) => base !== "home" && bases[base] === advance.runner)
      if (!from) return advance
      changed = true
      return { ...advance, from, result: from === advance.to && advance.result === "safe" ? "held" as const : advance.result }
    })

    // Duplicate starting bases in legacy records give no reliable running order.
    // Capping one of those runners behind the other can send him backwards.
    if (new Set(moved.map(a => a.from)).size !== moved.length) {
      return changed ? { ...event, runnerAdvances: moved } : event
    }

    // Lead runner first, with the batter starting at index zero.
    let limit = 4
    const capped = new Map<(typeof moved)[number], (typeof moved)[number]>()
    for (const advance of [...moved].sort((a, b) => BASES.indexOf(b.from) - BASES.indexOf(a.from))) {
      if (advance.result === "out") continue
      let end = reach(advance.to)
      if (end === 4 && limit === 4) continue
      if (end >= limit) {
        end = limit - 1
        const to = BASES[end]
        if (!to || to === "home") continue
        changed = true
        capped.set(advance, { ...advance, to, result: to === advance.from ? "held" : "safe" })
      }
      limit = end
    }
    return changed ? { ...event, runnerAdvances: moved.map((advance) => capped.get(advance) ?? advance) } : event
  })
}

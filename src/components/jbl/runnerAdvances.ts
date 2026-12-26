import type { GameEvent } from "./types"

/**
 * 2026 game files can record a runner's advance from the base he held before a steal or a wild pitch,
 * which draws him twice: standing on his real base and running from the old one. The bases on the
 * pitch before the play say where he actually was, so the advance starts there.
 */
export function fixRunnerAdvances(events: GameEvent[]): GameEvent[] {
  return events.map((event, index) => {
    const pitch = events[index - 1]
    if (event.type !== "play" || pitch?.type !== "pitch" || !pitch.bases) return event
    const bases = pitch.bases
    let changed = false
    const runnerAdvances = event.runnerAdvances.map((advance) => {
      if (advance.from === "home" || bases[advance.from] === advance.runner) return advance
      const from = (["first", "second", "third"] as const).find((base) => bases[base] === advance.runner)
      if (!from) return advance
      changed = true
      return { ...advance, from, result: from === advance.to && advance.result === "safe" ? "held" as const : advance.result }
    })
    return changed ? { ...event, runnerAdvances } : event
  })
}

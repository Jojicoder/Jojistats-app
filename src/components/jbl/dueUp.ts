import type { GameData, GameEvent } from "./types"

type PlateAppearance = { at: number; slot: number; name: string; unannounced: boolean }

/**
 * Every plate appearance of one side with its place in the batting order, and the order as it
 * stood after `until` events. Some games have a bench player batting with no substitution on
 * record: he holds the place that was due, and is marked unannounced.
 */
function battingOrder(game: GameData, events: GameEvent[], isTop: boolean, until: number) {
  const side = isTop ? "away" : "home"
  const order = [...(isTop ? game.awayLineup : game.homeLineup)]
  const appearances: PlateAppearance[] = []
  let atUntil = [...order]
  let top = true, last = -1
  events.forEach((event, at) => {
    if (event.type === "half_inning") top = event.isTop
    else if (event.type === "play" && top === isTop) {
      let slot = order.indexOf(event.batter)
      const unannounced = slot < 0
      if (unannounced) order[(slot = (last + 1) % order.length)] = event.batter
      appearances.push({ at, slot, name: event.batter, unannounced })
      last = slot
    } else if (event.type === "substitution" && event.subType !== "pitching" && event.team === side) {
      const slot = order.indexOf(event.playerOut)
      if (slot >= 0) order[slot] = event.playerIn
    }
    if (at < until) atUntil = [...order]
  })
  return { appearances, order: atUntil }
}

/**
 * The next three batters for the side coming to bat after `idx` events. Substitutions
 * announced later in the game are not given away.
 */
export function dueUpBatters(game: GameData, events: GameEvent[], idx: number, isTop: boolean) {
  const { appearances, order } = battingOrder(game, events, isTop, idx)
  const last = appearances.findLast(pa => pa.at < idx)?.slot ?? -1
  return [1, 2, 3].map(step => {
    const slot = (last + step) % order.length
    const next = appearances.find(pa => pa.at >= idx && pa.slot === slot)
    return { order: slot + 1, name: next?.unannounced ? next.name : order[slot] }
  })
}

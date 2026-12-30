import playerIds from "./playerIds.json"

const index: Record<string, (string | number)[][]> = playerIds

/** Game data names players by team and name; without a season this is the latest holder. */
export function playerId(team: string, name: string, season = Infinity) {
  const holder = index[`${team}:${name}`]?.findLast(([from]) => Number(from) <= season)
  return holder ? String(holder[1]) : null
}

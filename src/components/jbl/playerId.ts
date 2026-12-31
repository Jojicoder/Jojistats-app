import playerIds from "./playerIds.json"

const index: Record<string, (string | number | null)[][]> = playerIds

/** Game data names players by team and name. Returns the holder of that name in that season. */
export function findPlayerId(team: string, name: string, season: number) {
  const holder = index[`${team}:${name}`]?.findLast(([from]) => Number(from) <= season)
  if (!holder) return null
  const [, id, born, skin] = holder
  return { id: String(id), age: born === null ? null : season - Number(born), skin: skin ? `#${skin}` : undefined }
}

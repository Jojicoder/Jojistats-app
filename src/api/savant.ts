// Baseball Savant has no documented API. This reads the CSV behind its
// percentile rankings page, so callers must cope with it failing or changing.
const PERCENTILE_URL = "https://baseballsavant.mlb.com/leaderboard/percentile-rankings"

export type PercentileRow = Record<string, string>

type PlayerType = "batter" | "pitcher"

const cache = new Map<string, Promise<Map<number, PercentileRow>>>()

function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quoted && char === '"' && line[i + 1] === '"') {
      cell += char
      i++
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === "," && !quoted) {
      cells.push(cell)
      cell = ""
    } else {
      cell += char
    }
  }
  cells.push(cell)
  return cells
}

async function fetchPercentiles(type: PlayerType, season: number) {
  const response = await fetch(`${PERCENTILE_URL}?type=${type}&year=${season}&csv=true`)
  if (!response.ok) throw new Error(`Percentile request failed: ${response.status}`)
  const [header, ...lines] = (await response.text()).replace(/^\uFEFF/, "").trim().split(/\r?\n/)
  const keys = splitCsvLine(header)
  return new Map(
    lines.map((line) => {
      const row = Object.fromEntries(splitCsvLine(line).map((value, i) => [keys[i], value]))
      return [Number(row.player_id), row]
    })
  )
}

/** One file covers the whole league, so it is fetched once per type and season. */
export async function getPercentiles(playerId: number, type: PlayerType, season: number) {
  const key = `${type}-${season}`
  let pending = cache.get(key)
  if (!pending) {
    pending = fetchPercentiles(type, season)
    cache.set(key, pending)
    pending.catch(() => cache.delete(key))
  }
  return (await pending).get(playerId) ?? null
}

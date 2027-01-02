import { ALL_TEAMS, DIVISIONS, DIVISION_NAMES } from "../sim/jblSeason"
import type { JblGameJson, JblSeasonJson } from "../sim/jblJsonTypes"
import type { Pool } from "../components/jbl/pool"

/** Newest first. A season is used once its first game has been played; the oldest is the fallback. */
export const JBL_SEASONS = [2027, 2026]
const seasonRootOf = (season: number) => `/jbl/seasons/${season}`

let activeSeasonPromise: Promise<number> | null = null

/** The season the app shows: the newest one that already has a finished game. */
export function getJblSeason(): Promise<number> {
  activeSeasonPromise ??= (async () => {
    for (const season of JBL_SEASONS.slice(0, -1)) {
      try {
        const response = await cachedFetch(`${seasonRootOf(season)}/season.json`)
        if (!response.ok) continue
        // Vite dev/preview and SPA hosts answer unknown paths with index.html.
        if (!response.contentType.includes("json")) continue
        const data = JSON.parse(response.text) as JblSeasonJson
        if (data.schedule?.some((game) => Boolean(game.finalScore))) return season
      } catch {
        // fall through to the next candidate
      }
    }
    return JBL_SEASONS[JBL_SEASONS.length - 1]
  })()
  return activeSeasonPromise
}

/** Data folder of a season; the current one when none is given. */
async function seasonRoot(season?: number): Promise<string> {
  return seasonRootOf(season ?? (await getJblSeason()))
}

export type JblTeam = {
  id: string
  name: string
  abbreviation: string
  league: string
  wins: number
  losses: number
  pct: number
  rs: number
  ra: number
  rsPerGame: number
  raPerGame: number
  hasStats: boolean
}

export type JblStandingLeague = {
  name: string
  teams: JblTeam[]
}

export type JblData = {
  season: JblSeasonJson
  games: JblGameJson[]
  allGamesCount: number
  visibleGameCount: number
  visibleThrough: string
  teams: JblTeam[]
  standings: JblStandingLeague[]
}

export type JblScheduleGame = JblSeasonJson["schedule"][number]

type CachedResponse = { ok: boolean; status: number; contentType: string; text: string }
const responseCache = new Map<string, Promise<CachedResponse>>()

/**
 * One request per URL for the whole visit: every tab asks for season.json, the game
 * index, stats and the pool, and each used to download them again. The text is cached
 * and parsed per caller, so nobody shares (or mutates) another caller's object.
 */
function cachedFetch(url: string): Promise<CachedResponse> {
  let hit = responseCache.get(url)
  if (!hit) {
    // index.html starts the season.json requests while the app code is still downloading
    const early = (window as unknown as { __jblEarly?: Record<string, Promise<Response>> }).__jblEarly?.[url]
    hit = (early ?? fetch(url)).then(async (response) => ({
      ok: response.ok,
      status: response.status,
      contentType: response.headers.get("content-type") ?? "",
      text: response.ok ? await response.text() : "",
    }))
    hit.catch(() => responseCache.delete(url))
    responseCache.set(url, hit)
  }
  return hit
}

async function fetchJson<T>(url: string, resource: string): Promise<T> {
  const response = await cachedFetch(url)
  if (!response.ok) throw new Error(`${resource} request failed: ${response.status}`)
  return JSON.parse(response.text) as T
}

/**
 * Per-game JSON is published gzip-compressed (<name>.json.gz) to keep the repo and
 * deploys small; older seasons (2026) are still plain. Try the .gz first, then the
 * plain file. Hosts differ on whether they add Content-Encoding to .gz files, so
 * the gzip magic bytes are checked instead of trusting headers, and an SPA
 * fallback page (HTML) for a missing .gz is treated as "not there".
 */
async function fetchGameJson<T>(url: string, resource: string): Promise<T> {
  const gz = await fetch(`${url}.gz`).catch(() => null)
  if (gz?.ok) {
    const buffer = await gz.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    if (bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
      const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))
      return JSON.parse(await new Response(stream).text()) as T
    }
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as T
    } catch {
      // Not JSON (HTML fallback) — use the plain file below.
    }
  }
  return fetchJson<T>(url, resource)
}

async function mapLimit<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let nextIndex = 0

  async function run() {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      results[current] = await worker(items[current])
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
  return results
}

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

export const jblTeamSlug = slug
/** Division a team plays in. */
export const jblTeamDivision = leagueForTeam

function teamAbbr(name: string) {
  return name.split(" ").slice(-1)[0].slice(0, 3).toUpperCase()
}

function leagueForTeam(teamName: string) {
  const entry = Object.entries(DIVISIONS).find(([, teams]) => teams.includes(teamName))
  return entry ? DIVISION_NAMES[entry[0]] ?? entry[0] : "JBL"
}

function todayKey() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function hydrateTeams(season: JblSeasonJson, visibleSchedule: JblScheduleGame[]): JblTeam[] {
  const knownTeams = new Set(season.teams.map((team) => team.name))
  const records = new Map<string, { wins: number; losses: number; rs: number; ra: number }>()

  for (const name of ALL_TEAMS) {
    records.set(name, { wins: 0, losses: 0, rs: 0, ra: 0 })
  }

  for (const game of visibleSchedule) {
    if (!game.finalScore) continue

    const away = records.get(game.away)
    const home = records.get(game.home)
    if (!away || !home) continue

    away.rs += game.finalScore.away
    away.ra += game.finalScore.home
    home.rs += game.finalScore.home
    home.ra += game.finalScore.away

    if (game.finalScore.away > game.finalScore.home) {
      away.wins += 1
      home.losses += 1
    } else if (game.finalScore.home > game.finalScore.away) {
      home.wins += 1
      away.losses += 1
    }
  }

  return ALL_TEAMS.map((name) => {
    const record = records.get(name) ?? { wins: 0, losses: 0, rs: 0, ra: 0 }
    const gamesPlayed = record.wins + record.losses
    return {
      id: slug(name),
      name,
      abbreviation: teamAbbr(name),
      league: leagueForTeam(name),
      wins: record.wins,
      losses: record.losses,
      pct: gamesPlayed > 0 ? record.wins / gamesPlayed : 0,
      rs: record.rs,
      ra: record.ra,
      rsPerGame: gamesPlayed > 0 ? record.rs / gamesPlayed : 0,
      raPerGame: gamesPlayed > 0 ? record.ra / gamesPlayed : 0,
      hasStats: knownTeams.has(name),
    }
  })
}

function buildStandings(teams: JblTeam[]): JblStandingLeague[] {
  const byName = new Map(teams.map((team) => [team.name, team]))

  return Object.entries(DIVISIONS).map(([key, leagueTeams]) => ({
    name: DIVISION_NAMES[key] ?? key,
    teams: leagueTeams
      .map((teamName) => byName.get(teamName))
      .filter((team): team is JblTeam => Boolean(team)),
  }))
}

async function loadGameDetails(
  schedule: JblScheduleGame[],
  gameFiles: string[],
  root: string,
): Promise<JblGameJson[]> {
  const availableFiles = new Set(gameFiles)
  const detailFiles = schedule
    .map((game) => game.gameFile.replace(/^games\//, ""))
    .filter((file) => availableFiles.has(file))

  return mapLimit(
    detailFiles,
    12,
    (file) => fetchGameJson<JblGameJson>(`${root}/games/${file}`, `JBL game ${file}`)
  )
}

/** Finished games up to a date; only one team's when `team` is given. */
export async function getJblVisibleGames(asOfDate = todayKey(), year?: number, team?: string): Promise<JblGameJson[]> {
  const root = await seasonRoot(year)
  const [season, gameFiles] = await Promise.all([
    fetchJson<JblSeasonJson>(`${root}/season.json`, "JBL season"),
    fetchJson<string[]>(`${root}/games/index.json`, "JBL game index"),
  ])

  return loadGameDetails(
    season.schedule.filter((game) =>
      game.date <= asOfDate && Boolean(game.finalScore) && (!team || game.away === team || game.home === team)),
    gameFiles,
    root,
  )
}

/** Ballparks don't move between seasons, and schedule.tsv doesn't name them. */
async function homeVenues(): Promise<Map<string, string>> {
  const oldest = JBL_SEASONS[JBL_SEASONS.length - 1]
  const data = (await fetchJsonOrNull(`${seasonRootOf(oldest)}/season.json`)) as JblSeasonJson | null
  return new Map(data?.schedule.map((game) => [game.home, game.venue]))
}

/**
 * Every regular-season game of a season. season.json only lists the games already played
 * (and doesn't exist before Opening Day); the rest come from schedule.tsv.
 */
export async function getJblSchedule(season: number): Promise<JblScheduleGame[]> {
  const root = seasonRootOf(season)
  const [data, planned] = await Promise.all([
    fetchJsonOrNull(`${root}/season.json`) as Promise<JblSeasonJson | null>,
    cachedFetch(`${root}/schedule.tsv`).catch(() => null),
  ])
  const played = data?.schedule ?? []
  // SPA hosts answer missing files with index.html.
  if (!planned?.ok || planned.contentType.includes("html")) return played

  const known = new Set(played.map((game) => game.gameId))
  const venues = await homeVenues()
  const upcoming = planned.text.split("\n").flatMap((line): JblScheduleGame[] => {
    const [number, , date, away, home] = line.trimEnd().split("\t")
    const gameId = `${season}-${number.padStart(3, "0")}`
    if (!home || known.has(gameId)) return []
    return [{ gameId, date, away, home, venue: venues.get(home) ?? "", status: "scheduled", gameFile: "" }]
  })
  return [...played, ...upcoming]
}

export async function getJblScheduleForDate(date: string, year?: number): Promise<JblScheduleGame[]> {
  const schedule = await getJblSchedule(year ?? (await getJblSeason()))
  return schedule.filter((game) => game.date === date)
}

export function jblGameSeason(gameId: string) {
  const year = Number(gameId.slice(0, 4))
  return JBL_SEASONS.includes(year) ? year : undefined
}

export async function getJblGameById(
  gameId: string,
): Promise<{ game: JblGameJson; schedule: JblScheduleGame } | null> {
  // Game ids start with their season, e.g. 2026-001
  const root = await seasonRoot(jblGameSeason(gameId))
  const season = await fetchJson<JblSeasonJson>(`${root}/season.json`, "JBL season")
  let schedule: JblScheduleGame | undefined = season.schedule.find((candidate) => candidate.gameId === gameId)
  if (!schedule) {
    // Postseason games are listed in playoffs.json, not in the regular-season schedule,
    // so they never affect the standings.
    const playoffs = await fetchJson<{ games?: JblScheduleGame[] }>(
      `${root}/playoffs.json`,
      "JBL playoffs",
    ).catch(() => null)
    schedule = playoffs?.games?.find((candidate) => candidate.gameId === gameId)
  }
  if (!schedule) return null

  const game = await fetchGameJson<JblGameJson>(`${root}/${schedule.gameFile}`, `JBL game ${gameId}`)
  return { game, schedule }
}

export type JblSeasonArchive = {
  season: number
  playedGames: number
  totalGames: number
  standings: JblStandingLeague[]
  playoffs: unknown | null
}

async function fetchJsonOrNull(url: string): Promise<unknown | null> {
  try {
    const response = await cachedFetch(url)
    if (!response.ok) return null
    // SPA hosts answer missing files with index.html.
    if (!response.contentType.includes("json")) return null
    return JSON.parse(response.text)
  } catch {
    return null
  }
}

export type JblStatBatter = {
  name: string; team: string; pos: string; age: number | null
  g: number; ab: number; r: number; h: number; rbi: number; bb: number; so: number; hr: number
}
export type JblStatPitcher = {
  name: string; team: string; role: string
  g: number; gs: number; outs: number; h: number; r: number; er: number; bb: number; so: number; hr: number
  w: number; l: number; sv: number
}
export type JblSeasonStats = {
  season: number
  throughDate: string
  gamesPlayed: number
  qualifying: { pa: number; outs: number }
  leagueEra: number
  awards: {
    mvp: { name: string; team: string; pos: string; value: number } | null
    bestPitcher: { name: string; team: string; role: string; value: number } | null
  }
  batters: JblStatBatter[]
  pitchers: JblStatPitcher[]
}

/** stats.json (season totals built by scripts/build-jbl-stats.mjs); null if the season has none yet. */
export async function getJblStats(season?: number): Promise<JblSeasonStats | null> {
  const year = season ?? (await getJblSeason())
  return (await fetchJsonOrNull(`${seasonRootOf(year)}/stats.json`)) as JblSeasonStats | null
}

/** awards.json (scripts/build-jbl-awards.ts); null if the season has none. */
export async function getJblAwards(year?: number) {
  return await fetchJsonOrNull(`${await seasonRoot(year)}/awards.json`)
}

/** budgets.tsv (scripts/build-jbl-budgets.mjs): each club's spending level, 1, 0 or -1. */
export async function getJblBudgets(season: number) {
  const response = await cachedFetch(`${seasonRootOf(season)}/budgets.tsv`).catch(() => null)
  // SPA hosts answer a missing file with index.html
  const rows = response?.ok && !response.text.startsWith("<") ? response.text.trim().split("\n") : []
  return new Map(rows.map((row) => row.split("\t")).filter((c) => c.length === 2).map(([team, level]) => [team, Number(level)]))
}

/** pool.json (scripts/build-jbl-pool.ts); null if the season has none. */
export async function getJblPool(year?: number) {
  return (await fetchJsonOrNull(`${await seasonRoot(year)}/pool.json`)) as Pool | null
}

export type JblSeasonOverview = {
  /** The schedule is available. */
  published: boolean
  /** At least one game has a result. */
  played: boolean
  openingDay: string | null
}

export async function getJblSeasonOverview(season: number): Promise<JblSeasonOverview> {
  const schedule = await getJblSchedule(season)
  const dates = schedule.map((game) => game.date).sort()
  return {
    published: dates.length > 0,
    played: schedule.some((game) => Boolean(game.finalScore)),
    openingDay: dates[0] ?? null,
  }
}

/** Regular-season games in a full JBL season (18 teams x 162 / 2). */
const JBL_SEASON_GAMES = 1458

/** Final (or current) standings and postseason of any published season. */
export async function getJblSeasonArchive(season: number): Promise<JblSeasonArchive | null> {
  const root = seasonRootOf(season)
  const data = (await fetchJsonOrNull(`${root}/season.json`)) as JblSeasonJson | null
  if (!data) return null
  const finished = data.schedule.filter((game) => Boolean(game.finalScore))
  return {
    season,
    playedGames: finished.length,
    // An incremental season.json only lists the games played so far
    totalGames: Math.max(data.schedule.length, JBL_SEASON_GAMES),
    standings: buildStandings(hydrateTeams(data, finished)),
    playoffs: await fetchJsonOrNull(`${root}/playoffs.json`),
  }
}

/**
 * One in-season move. Either `team` released a player and signed a free agent into the same roster
 * seat, or (slot "trade") it sent `released` to `partner` and received `signed` from them.
 */
export type JblTransaction = {
  date: string
  team: string
  slot: "bench" | "bullpen" | "trade"
  released: string
  signed: string
  prospectId: number
  partner: string
}

/** transactions.tsv (no header); empty until the season has a move. */
export async function getJblTransactions(year?: number): Promise<JblTransaction[]> {
  try {
    const response = await cachedFetch(`${await seasonRoot(year)}/transactions.tsv`)
    // SPA hosts answer missing files with index.html.
    if (!response.ok || response.contentType.includes("html")) return []
    return response.text.split("\n").flatMap((line) => {
      const [date, team, slot, released, signed, prospectId, partner] = line.trimEnd().split("\t")
      if (!partner || (slot !== "bench" && slot !== "bullpen" && slot !== "trade")) return []
      return [{ date, team, slot, released, signed, prospectId: Number(prospectId), partner }]
    })
  } catch {
    return []
  }
}

/** Engine-published draft files for one season (draft/draft.json etc.). */
export type JblDraftFiles = { season: number; draft: unknown; prospects: unknown; changes: unknown; progression: unknown | null }

/** The draft of one season, or the newest published one (a draft exists before its first game). */
export async function getJblDraft(year?: number): Promise<JblDraftFiles | null> {
  const getJson = async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) return null
    if (!(response.headers.get("content-type") ?? "").includes("json")) return null
    return response.json() as Promise<unknown>
  }
  for (const season of year ? [year] : JBL_SEASONS) {
    try {
      const root = seasonRootOf(season)
      const [draft, prospects, changes, progression] = await Promise.all([
        getJson(`${root}/draft/draft.json`),
        getJson(`${root}/draft/prospects.json`),
        getJson(`${root}/draft/roster-changes.json`),
        getJson(`${root}/progression/progression.json`).catch(() => null),
      ])
      if (draft && prospects && changes) return { season, draft, prospects, changes, progression }
    } catch {
      // try the next season
    }
  }
  return null
}

/** Pregame preview of one game: probable starters and the engine's win probability. */
export type JblPreviewGame = {
  gameId: string
  date: string
  away: string
  home: string
  venue: string
  awayStarter: { name: string; hand: "L" | "R"; overall: number }
  homeStarter: { name: string; hand: "L" | "R"; overall: number }
  winProbability: { away: number; home: number }
  moneyline: { away: number; home: number }
}

/** previews/<date>.json for the day's games (empty when none were published). */
export async function getJblPreviews(date: string, year?: number): Promise<JblPreviewGame[]> {
  const root = await seasonRoot(year)
  const json = (await fetchJsonOrNull(`${root}/previews/${date}.json`)) as { games?: JblPreviewGame[] } | null
  return json?.games ?? []
}

/** A team's record and last five results before a date (games on that date and later are never counted). */
export type JblRecentForm = { wins: number; losses: number; last5: ("W" | "L")[] }

export async function getJblRecentForm(date: string, year?: number): Promise<Map<string, JblRecentForm>> {
  const root = await seasonRoot(year)
  const season = await fetchJson<JblSeasonJson>(`${root}/season.json`, "JBL season")
  const forms = new Map<string, JblRecentForm>()
  const form = (team: string) => {
    let value = forms.get(team)
    if (!value) forms.set(team, value = { wins: 0, losses: 0, last5: [] })
    return value
  }
  const played = season.schedule.filter((game) => game.date < date && game.finalScore)
    .sort((a, b) => a.date.localeCompare(b.date) || a.gameId.localeCompare(b.gameId))
  for (const game of played) {
    const score = game.finalScore!
    for (const [team, won] of [[game.away, score.away > score.home], [game.home, score.home > score.away]] as const) {
      const entry = form(team)
      if (won) entry.wins++
      else entry.losses++
      entry.last5.push(won ? "W" : "L")
      if (entry.last5.length > 5) entry.last5.shift()
    }
  }
  return forms
}

/** Engine-published postseason (null until playoffs.json exists for the season). */
export async function getJblPlayoffs(year?: number): Promise<unknown | null> {
  const root = await seasonRoot(year)
  try {
    return await fetchJsonOrNull(`${root}/playoffs.json`)
  } catch {
    return null
  }
}

export async function getJblData(asOfDate = todayKey(), year?: number): Promise<JblData> {
  const root = await seasonRoot(year)
  const [season, gameFiles] = await Promise.all([
    fetchJson<JblSeasonJson>(`${root}/season.json`, "JBL season"),
    fetchJson<string[]>(`${root}/games/index.json`, "JBL game index"),
  ])
  const visibleSchedule = season.schedule
    .filter((game) => game.date <= asOfDate)
    .filter((game) => Boolean(game.finalScore))
  const todaySchedule = visibleSchedule.filter((game) => game.date === asOfDate)
  const games = await loadGameDetails(todaySchedule, gameFiles, root)
  const teams = hydrateTeams(season, visibleSchedule)

  return {
    season,
    games,
    allGamesCount: gameFiles.length,
    visibleGameCount: visibleSchedule.length,
    visibleThrough: asOfDate,
    teams,
    standings: buildStandings(teams),
  }
}

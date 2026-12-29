import type {
  DivisionRecord,
  GameLogSplit,
  MLBGame,
  MLBGameLiveFeed,
  MLBTeam,
  MLBTeamStats,
  RosterPlayer,
} from "../components/mlb/types"

const MLB_API = "https://statsapi.mlb.com/api/v1"
const MLB_LIVE_API = "https://statsapi.mlb.com/api/v1.1"

export const MLB_SEASON = new Date().getFullYear()
/** First season of the two-league era; the history tabs go back this far. */
export const MLB_FIRST_SEASON = 1901

type StandingsApiRecord = {
  division?: { name?: string }
  league?: { name?: string }
  teamRecords?: DivisionRecord["teamRecords"]
}

async function fetchJson(url: string, resource: string) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${resource} request failed: ${response.status}`)
  }
  return response.json()
}

export async function getGames(date: string): Promise<MLBGame[]> {
  const json = await fetchJson(
    `${MLB_API}/schedule?sportId=1&date=${date}&hydrate=linescore,probablePitcher,decisions,venue`,
    "Schedule"
  )
  return json.dates?.[0]?.games ?? []
}

/** First day of the regular season, as YYYY-MM-DD. */
export async function getOpeningDay(season: number): Promise<string> {
  const json = await fetchJson(`${MLB_API}/seasons/${season}?sportId=1`, "Season")
  const date = json.seasons?.[0]?.regularSeasonStartDate
  if (!date) throw new Error("Opening day not found")
  return date
}

export async function getGameLiveFeed(gamePk: number): Promise<MLBGameLiveFeed> {
  return fetchJson(`${MLB_LIVE_API}/game/${gamePk}/feed/live`, "Live game")
}

export async function getStandings(season = MLB_SEASON): Promise<DivisionRecord[]> {
  const json = await fetchJson(
    `${MLB_API}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason&hydrate=division,league`,
    "Standings"
  )

  return ((json.records ?? []) as StandingsApiRecord[]).flatMap((record) => {
    // There were no divisions before 1969, so those tables are named after the league
    const name = record.division?.name ?? record.league?.name
    return name && record.teamRecords ? [{ name, teamRecords: record.teamRecords }] : []
  })
}

export async function getAllTeams(season = MLB_SEASON): Promise<MLBTeam[]> {
  const json = await fetchJson(
    `${MLB_API}/teams?sportId=1&activeStatus=Y&season=${season}`,
    "Teams"
  )
  return (json.teams ?? []).filter((team: MLBTeam) => team.sport?.id === 1)
}

/** The team as it was that season: name, league and ballpark. */
export async function getTeam(teamId: number, season = MLB_SEASON): Promise<MLBTeam> {
  const json = await fetchJson(
    `${MLB_API}/teams/${teamId}?season=${season}&hydrate=league,division,venue`,
    "Team"
  )
  const team = json.teams?.[0] as MLBTeam | undefined
  if (!team) throw new Error("Team not found")
  return team
}

export async function getTeamStats(teamId: number, season = MLB_SEASON): Promise<MLBTeamStats> {
  const json = await fetchJson(
    `${MLB_API}/teams/${teamId}/stats?stats=season&group=hitting,pitching&season=${season}`,
    "Team stats"
  )

  const groups = (json.stats ?? []) as Array<{
    group?: { displayName?: string }
    splits?: Array<{ stat?: Record<string, number | string> }>
  }>

  const getGroup = (name: string) =>
    groups.find((entry) => entry.group?.displayName === name)?.splits?.[0]?.stat ?? {}

  return {
    hitting: getGroup("hitting"),
    pitching: getGroup("pitching"),
  }
}

export async function getTeamSchedule(teamId: number, season = MLB_SEASON): Promise<MLBGame[]> {
  const json = await fetchJson(
    `${MLB_API}/schedule?sportId=1&teamId=${teamId}&season=${season}&gameType=R&hydrate=linescore,probablePitcher,decisions,venue`,
    "Team schedule"
  )
  const games: MLBGame[] = (json.dates ?? []).flatMap((date: { games?: MLBGame[] }) => date.games ?? [])
  // A resumed or rescheduled game can be listed under two dates
  return [...new Map(games.map((game) => [game.gamePk, game])).values()]
}

export async function getRoster(teamId: number, season = MLB_SEASON): Promise<RosterPlayer[]> {
  // Finished seasons list everyone who was on the team during the year
  const rosterType = season === MLB_SEASON ? "active" : "fullSeason"
  const json = await fetchJson(
    `${MLB_API}/teams/${teamId}/roster?season=${season}&rosterType=${rosterType}&hydrate=person`,
    "Roster"
  )
  return json.roster ?? []
}

// Player data: for a finished season pass `teamId`, so that a traded player
// only shows what they did for that club.

type PlayerSplit = { team?: { id: number } }

const forTeam = <T extends PlayerSplit>(splits: T[], teamId?: number) =>
  teamId ? splits.filter((split) => split.team?.id === teamId) : splits

// MLB returns one row per club and a teamless total after a trade.
function seasonLine<T extends PlayerSplit>(rows: T[], teamId?: number) {
  if (teamId) return rows.find(row => row.team?.id === teamId)
  return rows.find(row => !row.team?.id) ?? (rows.length === 1 ? rows[0] : undefined)
}

const splitCodes = ["vr", "vl", "h", "a", "risp"] as const
type SplitCode = typeof splitCodes[number]
type SplitStat = {
  plateAppearances?: number
  battersFaced?: number
  atBats?: number
  avg?: string
  ops?: string
  homeRuns?: number
  strikeOuts?: number
  baseOnBalls?: number
}
export type PlayerSplits = Partial<Record<SplitCode, SplitStat>>

export async function getPlayerSplits(
  playerId: number, group: "hitting" | "pitching", season: number, teamId?: number
): Promise<PlayerSplits> {
  const json = await fetchJson(
    `${MLB_API}/people/${playerId}/stats?stats=statSplits&season=${season}&group=${group}&sitCodes=${splitCodes.join(",")}&gameType=R`,
    "Player splits"
  )
  const rows: (PlayerSplit & { split?: { code: string }; stat?: SplitStat })[] = json.stats?.[0]?.splits ?? []
  const result: PlayerSplits = {}
  for (const code of splitCodes) {
    const row = seasonLine(rows.filter(row => row.split?.code === code), teamId)
    if (row?.stat) result[code] = row.stat
  }
  return result
}

export async function getPlayerStats(
  playerId: number,
  group: "hitting" | "pitching",
  season = MLB_SEASON,
  teamId?: number
) {
  const json = await fetchJson(
    `${MLB_API}/people/${playerId}/stats?stats=season&season=${season}&group=${group}`,
    "Player stats"
  )
  const splits: (PlayerSplit & { stat?: Record<string, unknown> })[] = json.stats?.[0]?.splits ?? []
  return seasonLine(splits, teamId)?.stat ?? null
}

async function getGameLogSplits(playerId: number, group: "hitting" | "pitching", season: number) {
  const json = await fetchJson(
    `${MLB_API}/people/${playerId}/stats?stats=gameLog&season=${season}&group=${group}`,
    "Player game log"
  )
  return (json.stats?.[0]?.splits ?? []) as (GameLogSplit & PlayerSplit & { game?: { gamePk?: number } })[]
}

export async function getPlayerGameLog(
  playerId: number,
  group: "hitting" | "pitching",
  season = MLB_SEASON,
  teamId?: number
): Promise<GameLogSplit[]> {
  return forTeam(await getGameLogSplits(playerId, group, season), teamId)
}

export async function getPlayerRecentGamePks(
  playerId: number,
  limit = 15,
  season = MLB_SEASON,
  teamId?: number
): Promise<number[]> {
  return forTeam(await getGameLogSplits(playerId, "hitting", season), teamId)
    .slice(-limit)
    .map((split) => split.game?.gamePk)
    .filter((pk): pk is number => pk != null)
}

export type PostseasonTeam = { id: number; name: string; wins: number; isWinner: boolean }
export type PostseasonGame = {
  gamePk: number
  date: string
  gameNumber: number
  awayId: number
  homeId: number
  awayScore: number | null
  homeScore: number | null
  final: boolean
}
export type PostseasonSeries = {
  id: string // F_1 (Wild Card), D_1 (Division), L_1 (League Championship), W_1 (World Series)
  round: "F" | "D" | "L" | "W"
  /** AL for series 1-2 of a round (or L_1), NL for the rest; the World Series has none. */
  league: "AL" | "NL" | null
  bestOf: number
  teams: [PostseasonTeam, PostseasonTeam]
  winnerId: number | null
  games: PostseasonGame[]
}

type ApiGame = {
  gamePk: number
  officialDate: string
  gamesInSeries: number
  seriesGameNumber: number
  /** e.g. "AL Division Series" */
  seriesDescription?: string
  status?: { detailedState?: string; abstractGameState?: string }
  teams: {
    away: { team: { id: number; name: string }; score?: number; leagueRecord?: { wins: number } }
    home: { team: { id: number; name: string }; score?: number; leagueRecord?: { wins: number } }
  }
}

/** Real MLB postseason for one season, grouped by series. Empty before the postseason starts. */
export async function getPostseason(season: number): Promise<PostseasonSeries[]> {
  const json = await fetchJson(
    `${MLB_API}/schedule/postseason/series?season=${season}&sportId=1`,
    "Postseason"
  )
  const result: PostseasonSeries[] = []
  const entries = (json.series ?? []) as { series: { id: string }; games: ApiGame[] }[]
  // For some seasons (e.g. 2003) the API mixes two matchups under one series id
  const matchups = entries.flatMap((entry) => {
    const byTeams = new Map<string, ApiGame[]>()
    for (const game of entry.games) {
      const key = [game.teams.away.team.id, game.teams.home.team.id].sort((a, b) => a - b).join("-")
      byTeams.set(key, [...(byTeams.get(key) ?? []), game])
    }
    return [...byTeams].map(([key, games]) => ({
      seriesId: entry.series.id,
      id: byTeams.size > 1 ? `${entry.series.id}-${key}` : entry.series.id,
      games: games.sort((a, b) => a.seriesGameNumber - b.seriesGameNumber),
    }))
  })
  for (const { seriesId, id, games } of matchups) {
    const round = seriesId[0] as PostseasonSeries["round"]
    if (!["F", "D", "L", "W"].includes(round)) continue
    const first = games[0]
    const prefix = first.seriesDescription?.slice(0, 2)
    const bestOf = first.gamesInSeries
    const latest = [...games].reverse().find((g) => g.status?.abstractGameState === "Final") ?? null
    const ids = [first.teams.away.team, first.teams.home.team]
    const winsOf = (id: number) => {
      if (!latest) return 0
      const side = latest.teams.away.team.id === id ? latest.teams.away : latest.teams.home
      return side.leagueRecord?.wins ?? 0
    }
    const teams = ids.map((team) => ({
      id: team.id,
      name: team.name,
      wins: winsOf(team.id),
      isWinner: false,
    })) as [PostseasonTeam, PostseasonTeam]
    const needed = Math.ceil(bestOf / 2)
    const winner = teams.find((team) => team.wins >= needed)
    if (winner) winner.isWinner = true
    result.push({
      id,
      round,
      league: round !== "W" && (prefix === "AL" || prefix === "NL") ? prefix : null,
      bestOf,
      teams,
      winnerId: winner?.id ?? null,
      games: games.map((g) => ({
        gamePk: g.gamePk,
        date: g.officialDate,
        gameNumber: g.seriesGameNumber,
        awayId: g.teams.away.team.id,
        homeId: g.teams.home.team.id,
        awayScore: g.teams.away.score ?? null,
        homeScore: g.teams.home.score ?? null,
        final: g.status?.abstractGameState === "Final",
      })),
    })
  }
  return result
}

// ── Leaders ──────────────────────────────────────────────────────────

export type LeaderEntry = { rank: number; value: string; personId: number; name: string; teamId: number; team: string }
export type LeaderCategory = { key: string; entries: LeaderEntry[] }

export const HITTING_LEADERS = ["homeRuns", "battingAverage", "runsBattedIn", "stolenBases", "hits", "onBasePlusSlugging"]
export const PITCHING_LEADERS = ["earnedRunAverage", "strikeouts", "wins", "saves", "walksAndHitsPerInningPitched", "inningsPitched"]

export async function getLeaders(season: number, group: "hitting" | "pitching", limit = 5): Promise<LeaderCategory[]> {
  const categories = group === "hitting" ? HITTING_LEADERS : PITCHING_LEADERS
  const json = await fetchJson(
    `${MLB_API}/stats/leaders?leaderCategories=${categories.join(",")}&season=${season}&sportId=1&limit=${limit}&statGroup=${group}`,
    "Leaders"
  )
  const byKey = new Map<string, LeaderCategory>()
  for (const category of (json.leagueLeaders ?? []) as {
    leaderCategory: string
    leaders?: { rank: number; value: string; person: { id: number; fullName: string }; team: { id: number; name: string } }[]
  }[]) {
    byKey.set(category.leaderCategory, {
      key: category.leaderCategory,
      entries: (category.leaders ?? []).map((l) => ({
        rank: l.rank,
        value: l.value,
        personId: l.person.id,
        name: l.person.fullName,
        teamId: l.team.id,
        team: l.team.name,
      })),
    })
  }
  // Keep our own order; drop categories the API returned empty.
  return categories.map((key) => byKey.get(key)).filter((c): c is LeaderCategory => Boolean(c && c.entries.length))
}

// ── Wild card standings ──────────────────────────────────────────────

export type WildCardRow = {
  teamId: number
  name: string
  wins: number
  losses: number
  pct: string
  rank: number
  gamesBack: string
  clinched: boolean
  clinchCode: string
}
export type WildCardLeague = { league: "AL" | "NL"; rows: WildCardRow[] }

export async function getWildCardStandings(season = MLB_SEASON): Promise<WildCardLeague[]> {
  const json = await fetchJson(
    `${MLB_API}/standings?leagueId=103,104&season=${season}&standingsTypes=wildCard`,
    "Wild card standings"
  )
  return ((json.records ?? []) as {
    league?: { id: number }
    teamRecords?: {
      team: { id: number; name: string }
      wins: number
      losses: number
      leagueRecord?: { pct: string }
      wildCardRank?: string
      wildCardGamesBack?: string
      clinched?: boolean
      clinchIndicator?: string
    }[]
  }[])
    .filter((record) => record.teamRecords?.length)
    .map((record) => ({
      league: record.league?.id === 103 ? ("AL" as const) : ("NL" as const),
      rows: (record.teamRecords ?? []).map((row) => ({
        teamId: row.team.id,
        name: row.team.name,
        wins: row.wins,
        losses: row.losses,
        pct: row.leagueRecord?.pct ?? "",
        rank: Number(row.wildCardRank ?? 0),
        gamesBack: row.wildCardGamesBack ?? "-",
        clinched: Boolean(row.clinched),
        clinchCode: row.clinchIndicator ?? "",
      })),
    }))
}

// ── Awards ───────────────────────────────────────────────────────────

export const AWARD_IDS = ["ALMVP", "NLMVP", "ALCY", "NLCY", "ALROY", "NLROY", "ALMOY", "NLMOY"] as const
export type AwardWinner = { id: string; name: string; personId: number; player: string; teamId: number | null }

export async function getAwards(season: number): Promise<AwardWinner[]> {
  const results = await Promise.all(
    AWARD_IDS.map(async (id): Promise<AwardWinner | null> => {
      try {
        const json = await fetchJson(`${MLB_API}/awards/${id}/recipients?season=${season}`, "Award")
        const first = (json.awards ?? [])[0] as
          | { name: string; player: { id: number; nameFirstLast?: string; fullName?: string }; team?: { id: number } }
          | undefined
        if (!first) return null
        return {
          id,
          name: first.name,
          personId: first.player.id,
          player: first.player.nameFirstLast ?? first.player.fullName ?? "",
          teamId: first.team?.id ?? null,
        }
      } catch {
        return null
      }
    })
  )
  return results.filter((r): r is AwardWinner => r !== null)
}

// ── Transactions ─────────────────────────────────────────────────────

export type MlbTransaction = {
  id: number
  date: string
  typeCode: string
  type: string
  description: string
  personId: number | null
  player: string
  fromTeamId: number | null
  toTeamId: number | null
}

export async function getTransactions(startDate: string, endDate: string): Promise<MlbTransaction[]> {
  const json = await fetchJson(
    `${MLB_API}/transactions?startDate=${startDate}&endDate=${endDate}&sportId=1`,
    "Transactions"
  )
  return ((json.transactions ?? []) as {
    id: number
    date?: string
    typeCode: string
    typeDesc: string
    description?: string
    person?: { id: number; fullName: string }
    fromTeam?: { id: number }
    toTeam?: { id: number }
  }[])
    .filter((t) => t.description && t.date)
    .map((t) => ({
      id: t.id,
      date: t.date as string,
      typeCode: t.typeCode,
      type: t.typeDesc,
      description: t.description as string,
      personId: t.person?.id ?? null,
      player: t.person?.fullName ?? "",
      fromTeamId: t.fromTeam?.id ?? null,
      toTeamId: t.toTeam?.id ?? null,
    }))
}

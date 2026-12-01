import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import PageShell from "../components/layout/PageShell"
import {
  getAllTeams,
  getRoster,
  getTeam,
  getTeamSchedule,
  getTeamStats,
  MLB_FIRST_SEASON,
  MLB_SEASON,
} from "../api/mlb"
import type {
  MLBGame,
  MLBTeam,
  MLBTeamStats,
  RosterPlayer,
} from "../components/mlb/types"
import { getStatColor } from "../components/mlb/playerStats"
import { applyGlobalMLBTheme, clearGlobalMLBTheme, getTeamThemeStyle } from "../components/mlb/teamTheme"
import { leagueTabs, MLB_TABS } from "../config/leagueTabs"
import SectionCard from "../components/ui/SectionCard"
import ColorStatTile from "../components/ui/ColorStatTile"
import SeasonSelect from "../components/mlb/SeasonSelect"
import PlayerSeasonPanel from "../components/mlb/PlayerSeasonPanel"
import { teamPath } from "../components/mlb/teamPath"
import { useResetOnChange } from "../hooks/useResetOnChange"

const POSITION_ORDER: Record<string, number> = {
  SP: 0, RP: 1, CL: 2, P: 3,
  C: 4, "1B": 5, "2B": 6, "3B": 7, SS: 8,
  LF: 9, CF: 10, RF: 11, OF: 12, DH: 13,
}

export default function MLBTeamPage() {
  const { teamId: teamIdParam } = useParams()
  const navigate = useNavigate()
  const teamId = Number(teamIdParam)
  const [searchParams] = useSearchParams()
  const requestedSeason = Number(searchParams.get("season"))
  const season =
    Number.isInteger(requestedSeason) && requestedSeason >= MLB_FIRST_SEASON && requestedSeason <= MLB_SEASON
      ? requestedSeason
      : MLB_SEASON
  const isPastSeason = season !== MLB_SEASON
  const pageKey = `${teamId}:${season}`

  const [team, setTeam] = useState<MLBTeam | null>(null)
  const [teams, setTeams] = useState<MLBTeam[]>([])
  const [roster, setRoster] = useState<RosterPlayer[]>([])
  const [stats, setStats] = useState<MLBTeamStats | null>(null)
  const [schedule, setSchedule] = useState<MLBGame[]>([])
  const [loadedKey, setLoadedKey] = useState("")
  const [requestError, setRequestError] = useState<{ key: string; message: string } | null>(null)
  const [showAllGames, setShowAllGames] = useState(false)
  const [openPlayer, setOpenPlayer] = useState<RosterPlayer | null>(null)
  const isValidTeamId = Number.isInteger(teamId) && teamId > 0

  // The header list always shows today's teams, whatever season is open
  useEffect(() => {
    getAllTeams()
      .then((all) => setTeams([...all].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {})
  }, [])

  useResetOnChange([pageKey], () => {
    setShowAllGames(false)
    setOpenPlayer(null)
  })

  useEffect(() => {
    if (!isValidTeamId) return

    let cancelled = false

    const key = `${teamId}:${season}`
    Promise.all([
      getTeam(teamId, season),
      getRoster(teamId, season),
      getTeamStats(teamId, season),
      getTeamSchedule(teamId, season),
    ])
      .then(([teamData, rosterData, statsData, scheduleData]) => {
        if (cancelled) return
        setTeam(teamData)
        setRoster(rosterData)
        setStats(statsData)
        setSchedule(scheduleData)
        setLoadedKey(key)
        setRequestError(null)
      })
      .catch(() => {
        if (cancelled) return
        setRequestError({
          key,
          message: season === MLB_SEASON ? "Failed to load this MLB team." : `No data for this team in ${season}.`,
        })
      })

    return () => {
      cancelled = true
    }
  }, [isValidTeamId, teamId, season])

  useEffect(() => {
    applyGlobalMLBTheme(teamId)
    return () => clearGlobalMLBTheme()
  }, [teamId])

  const sortedRoster = useMemo(
    () => [...roster].sort((a, b) => {
      const positionDifference =
        (POSITION_ORDER[a.position.abbreviation] ?? 99) -
        (POSITION_ORDER[b.position.abbreviation] ?? 99)
      if (positionDifference !== 0) return positionDifference
      return Number(a.jerseyNumber ?? 999) - Number(b.jerseyNumber ?? 999)
    }),
    [roster]
  )

  const completedGames = useMemo(
    () => schedule
      .filter((game) => game.status.abstractGameState === "Final")
      .sort((a, b) => b.gameDate.localeCompare(a.gameDate)),
    [schedule]
  )

  const wins = Number(stats?.pitching.wins ?? 0)
  const losses = Number(stats?.pitching.losses ?? 0)
  const gamesPlayed = Number(stats?.hitting.gamesPlayed ?? wins + losses)
  const winPercentage = gamesPlayed > 0 ? wins / gamesPlayed : Number.NaN
  const recordColor = getRecordColor(winPercentage)
  const error = !isValidTeamId
    ? "Invalid MLB team."
    : requestError?.key === pageKey
    ? requestError.message
    : ""
  const loading = isValidTeamId && loadedKey !== pageKey && !error
  const currentTeam = teams.find((candidate) => candidate.id === teamId)
  const shownGames = showAllGames ? completedGames : completedGames.slice(0, 8)
  const changeSeason = (next: number) => navigate(teamPath(teamId, next))

  const handleChangeTeam = (name: string) => {
    const selected = teams.find((candidate) => candidate.name === name)
    if (selected) navigate(`/mlb/teams/${selected.id}`)
  }

  return (
    <PageShell
      variant="mlb"
      style={getTeamThemeStyle(teamId)}
      headerProps={{
        teamName: currentTeam?.name ?? "",
        teams: teams.map((candidate) => candidate.name),
        onChangeTeam: handleChangeTeam,
        placeholder: "Select an MLB team...",
      }}
      activeView="team"
      onChangeView={() => {}}
      tabs={leagueTabs(MLB_TABS, (view) =>
        view === "team" ? undefined : `/mlb?teamId=${teamId}&view=${view}`
      )}
    >
        {isPastSeason && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            <span>Viewing the {season} season</span>
            <button type="button" onClick={() => changeSeason(MLB_SEASON)} className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700">
              Back to {MLB_SEASON}
            </button>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
            Loading team...
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">
            <span>{error}</span>
            {isValidTeamId && (
              <SeasonSelect season={season} onChange={changeSeason} from={Number(currentTeam?.firstYearOfPlay) || MLB_FIRST_SEASON} />
            )}
          </div>
        )}

        {!loading && !error && team && stats && (
          <div className="space-y-5">
            <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <img
                    src={`https://www.mlbstatic.com/team-logos/${team.id}.svg`}
                    alt={`${team.name} logo`}
                    className="h-14 w-14 shrink-0 object-contain sm:h-20 sm:w-20"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-green-700 sm:text-xs sm:tracking-widest">
                      {team.division?.name ?? team.league?.name ?? "MLB Team"}
                    </p>
                    <h1 className="mt-1 text-xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
                      {team.name}
                    </h1>
                    <p className="mt-1 text-sm text-gray-400">
                      {team.venue?.name ?? ""}
                    </p>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400">
                  Season
                  <SeasonSelect season={season} onChange={changeSeason} from={Number(currentTeam?.firstYearOfPlay) || MLB_FIRST_SEASON} />
                </label>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                <SummaryCard
                  label="Record"
                  value={`${wins}-${losses}`}
                  detail={`${gamesPlayed} games`}
                  color={recordColor}
                />
                <SummaryCard
                  label="Win PCT"
                  value={String(stats.pitching.winPercentage ?? "—")}
                  color={recordColor}
                />
                <SummaryCard label="Games" value={String(gamesPlayed)} />
                <SummaryCard label="Players" value={String(roster.length)} />
              </div>
            </section>

            <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1 space-y-5">
                <SectionCard title="Roster">
                  <div className="mt-4 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {sortedRoster.map((player) => {
                      const card = (
                        <>
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-green-200 bg-green-50 text-xs font-bold text-green-900">
                            {player.jerseyNumber || "—"}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-800">
                              {player.person.fullName}
                            </p>
                            <p className="text-xs text-gray-400">{player.position.abbreviation}</p>
                          </div>
                        </>
                      )
                      const cardClass = "flex items-center gap-3 rounded-xl bg-[#f7f8f3] px-3 py-2.5 text-left transition hover:bg-[#eef0e9] hover:shadow-sm"
                      // The Players tab only covers this season, so older ones open here
                      return isPastSeason ? (
                        <button key={player.person.id} type="button" onClick={() => setOpenPlayer(player)} className={`cursor-pointer ${cardClass}`}>
                          {card}
                        </button>
                      ) : (
                        <Link key={player.person.id} to={`/mlb?teamId=${team.id}&view=players&playerId=${player.person.id}`} className={cardClass}>
                          {card}
                        </Link>
                      )
                    })}
                  </div>
                </SectionCard>

                <SectionCard title="Team Batting">
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
                    <MlbStatTile label="AVG" value={String(stats.hitting.avg ?? "—")} />
                    <MlbStatTile label="OBP" value={String(stats.hitting.obp ?? "—")} />
                    <MlbStatTile label="OPS" value={String(stats.hitting.ops ?? "—")} />
                    <MlbStatTile label="HR" value={String(stats.hitting.homeRuns ?? "—")} />
                    <MlbStatTile label="RBI" value={String(stats.hitting.rbi ?? "—")} />
                  </div>
                </SectionCard>

                <SectionCard title="Team Pitching">
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
                    <MlbStatTile label="ERA" value={String(stats.pitching.era ?? "—")} />
                    <MlbStatTile label="WHIP" value={String(stats.pitching.whip ?? "—")} />
                    <MlbStatTile label="IP" value={String(stats.pitching.inningsPitched ?? "—")} />
                    <MlbStatTile label="SO" value={String(stats.pitching.strikeOuts ?? "—")} />
                    <MlbStatTile label="BB" value={String(stats.pitching.baseOnBalls ?? "—")} />
                  </div>
                </SectionCard>
              </div>

              <aside className="shrink-0 lg:w-72">
                <div className="rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-4">
                  <h2 className="text-base font-bold text-gray-900">{isPastSeason ? "Results" : "Recent Results"}</h2>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {showAllGames ? `All ${completedGames.length} games` : `Last ${shownGames.length} completed games`} · tap for details
                  </p>
                  <div className={`mt-4 space-y-2 ${showAllGames ? "max-h-[70dvh] overflow-y-auto" : ""}`}>
                    {shownGames.map((game) => (
                      <Link
                        key={game.gamePk}
                        to={`/mlb/games/${game.gamePk}?teamId=${team.id}&date=${game.gameDate.slice(0, 10)}`}
                        className="block rounded-xl transition hover:shadow-sm"
                      >
                        <GameResult game={game} teamId={team.id} />
                      </Link>
                    ))}
                  </div>
                  {completedGames.length > 8 && (
                    <button type="button" onClick={() => setShowAllGames((value) => !value)} className="mt-3 w-full cursor-pointer rounded-xl border border-gray-200 py-2 text-sm font-semibold text-green-900 hover:bg-green-50">
                      {showAllGames ? "Show fewer" : `Show all ${completedGames.length} games`}
                    </button>
                  )}
                </div>
              </aside>
            </div>

          </div>
        )}
        {openPlayer && !loading && (
          <PlayerSeasonPanel
            key={openPlayer.person.id}
            playerId={openPlayer.person.id}
            name={openPlayer.person.fullName}
            teamId={teamId}
            season={season}
            onClose={() => setOpenPlayer(null)}
          />
        )}
    </PageShell>
  )
}

function SummaryCard({
  label,
  value,
  detail,
  color = NEUTRAL_STAT_COLOR,
}: {
  label: string
  value: string
  detail?: string
  color?: StatColor
}) {
  return (
    <div className={`rounded-xl p-3 sm:p-4 ${color.bg}`}>
      <p className={`text-xs font-bold uppercase tracking-widest ${color.lbl}`}>
        {label}
      </p>
      <p className={`mt-2 text-xl font-extrabold sm:text-2xl ${color.val}`}>
        {value}
      </p>
      {detail && <p className="mt-0.5 text-xs text-gray-400">{detail}</p>}
    </div>
  )
}

type StatColor = ReturnType<typeof getStatColor>

const NEUTRAL_STAT_COLOR: StatColor = {
  bg: "bg-[#f7f8f3]",
  lbl: "text-gray-400",
  val: "text-gray-900",
}

function getRecordColor(winPercentage: number): StatColor {
  if (!Number.isFinite(winPercentage)) return NEUTRAL_STAT_COLOR
  if (winPercentage >= 0.55) {
    return { bg: "bg-emerald-50", lbl: "text-emerald-700", val: "text-emerald-900" }
  }
  if (winPercentage <= 0.45) {
    return { bg: "bg-rose-50", lbl: "text-rose-600", val: "text-rose-900" }
  }
  return NEUTRAL_STAT_COLOR
}

function GameResult({ game, teamId }: { game: MLBGame; teamId: number }) {
  const teamSide = game.teams.home.team.id === teamId ? game.teams.home : game.teams.away
  const opponent = game.teams.home.team.id === teamId ? game.teams.away : game.teams.home
  const result = teamSide.score === opponent.score ? "T" : teamSide.isWinner ? "W" : "L"

  return (
    <div className="rounded-xl bg-[#f7f8f3] px-3 py-3">
      <div className="flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
          result === "W"
            ? "bg-emerald-100 text-emerald-800"
            : result === "L"
            ? "bg-red-100 text-red-700"
            : "bg-gray-100 text-gray-500"
        }`}>
          {result}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-gray-900">
            vs {opponent.team.name}
          </p>
          <p className="text-xs text-gray-400">
            {new Date(game.gameDate).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>
        <span className="text-sm font-extrabold tabular-nums text-gray-700">
          {teamSide.score ?? 0}-{opponent.score ?? 0}
        </span>
      </div>
    </div>
  )
}

function MlbStatTile({ label, value }: { label: string; value: string }) {
  return <ColorStatTile label={label} value={value} color={getStatColor(label, value)} />
}

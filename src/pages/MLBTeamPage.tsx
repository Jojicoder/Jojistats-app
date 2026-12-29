import { useMlbTeams } from "../hooks/useMlbTeams"
import SeasonForm from "../components/mlb/SeasonForm"
import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import PageShell from "../components/layout/PageShell"
import {
  getRoster,
  getTeam,
  getTeamSchedule,
  getTeamStats,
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
import ScoreHeader from "../components/layout/ScoreHeader"
import ColorStatTile from "../components/ui/ColorStatTile"
import SeasonSelect from "../components/mlb/SeasonSelect"
import { teamPath } from "../components/mlb/teamPath"
import { withSeason } from "../components/mlb/season"
import { useMlbSeason } from "../hooks/useMlbSeason"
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
  const { season, setSeason } = useMlbSeason()
  const isPastSeason = season !== MLB_SEASON
  const pageKey = `${teamId}:${season}`

  const [team, setTeam] = useState<MLBTeam | null>(null)
  const [roster, setRoster] = useState<RosterPlayer[]>([])
  const [stats, setStats] = useState<MLBTeamStats | null>(null)
  const [schedule, setSchedule] = useState<MLBGame[]>([])
  const [loadedKey, setLoadedKey] = useState("")
  const [requestError, setRequestError] = useState<{ key: string; message: string } | null>(null)
  const [showAllGames, setShowAllGames] = useState(false)
  const isValidTeamId = Number.isInteger(teamId) && teamId > 0

  const teams = useMlbTeams(season)

  useResetOnChange([pageKey], () => {
    setShowAllGames(false)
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
      .filter((game) => game.status.abstractGameState === "Final" && game.teams.home.score != null && game.teams.away.score != null)
      .sort((a, b) => b.gameDate.localeCompare(a.gameDate)),
    [schedule]
  )

  const wins = Number(stats?.pitching.wins ?? 0)
  const losses = Number(stats?.pitching.losses ?? 0)
  const gamesPlayed = Number(stats?.hitting.gamesPlayed ?? wins + losses)
  const error = !isValidTeamId
    ? "Invalid MLB team."
    : requestError?.key === pageKey
    ? requestError.message
    : ""
  const loading = isValidTeamId && loadedKey !== pageKey && !error
  const currentTeam = teams.find((candidate) => candidate.id === teamId)
  const shownGames = showAllGames ? completedGames : completedGames.slice(0, 8)

  const handleChangeTeam = (name: string) => {
    const selected = teams.find((candidate) => candidate.name === name)
    if (selected) navigate(teamPath(selected.id, season))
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
        seasonControl: <SeasonSelect season={season} onChange={setSeason} />,
      }}
      activeView="team"
      onChangeView={() => {}}
      tabs={leagueTabs(MLB_TABS, (view) =>
        view === "team" ? undefined : withSeason(`/mlb?teamId=${teamId}&view=${view}`, season)
      )}
    >
        {loading && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
            Loading team...
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && team && stats && (
          <div className="league-content mx-auto max-w-[1500px] space-y-5">
            <ScoreHeader
              className="league-heading rounded-2xl"
              eyebrow={<>{team.division?.name ?? team.league?.name ?? "MLB Team"} · {season} Season</>}
              title={team.name}
              leading={
                <img
                  src={`https://www.mlbstatic.com/team-logos/team-cap-on-dark/${team.id}.svg`}
                  alt={`${team.name} logo`}
                  className="size-20 shrink-0 object-contain sm:size-28"
                />
              }
              actions={team.venue?.name && <span className="rounded-full bg-black/25 px-3 py-1 text-xs font-bold">{team.venue.name}</span>}
              stats={[
                ["Record", `${wins}-${losses}`],
                ["Win PCT", String(stats.pitching.winPercentage ?? "—")],
                ["Games", gamesPlayed],
                ["Players", roster.length],
              ]}
            />

            <SeasonForm games={completedGames} teamId={teamId} />
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1 space-y-5">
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
                <SectionCard title="Roster">
                  <div className="mt-4 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4">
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
                      return (
                        <Link
                          key={player.person.id}
                          to={withSeason(`/mlb?teamId=${team.id}&view=players&playerId=${player.person.id}`, season)}
                          className="flex items-center gap-3 rounded-xl bg-[#f7f8f3] px-3 py-2.5 transition hover:bg-[#eef0e9] hover:shadow-sm"
                        >
                          {card}
                        </Link>
                      )
                    })}
                  </div>
                </SectionCard>
              </div>

              <aside className="shrink-0 lg:w-80">
                <div className="rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-4">
                  <h2 className="text-base font-bold text-gray-900">{isPastSeason ? "Results" : "Recent Results"}</h2>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {showAllGames ? `All ${completedGames.length} games` : `Last ${shownGames.length} completed games`} · tap for details
                  </p>
                  <div className={`mt-4 space-y-2 ${showAllGames ? "max-h-[70dvh] overflow-y-auto" : ""}`}>
                    {shownGames.map((game) => (
                      <Link
                        key={game.gamePk}
                        to={withSeason(`/mlb/games/${game.gamePk}?teamId=${team.id}&date=${game.gameDate.slice(0, 10)}`, season)}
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
    </PageShell>
  )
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
            {game.teams.home.team.id === teamId ? "vs" : "at"} {opponent.team.name}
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

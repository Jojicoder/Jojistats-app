import { useEffect, useMemo, useState } from "react"
import { TeamBanner, SeasonReport } from "../components/jbl/TeamProfile"
import { Link, useNavigate, useParams } from "react-router-dom"
import PageShell from "../components/layout/PageShell"
import { getJblData, getJblPool, getJblVisibleGames, type JblTeam, getJblSeasonOverview, JBL_SEASONS, jblTeamSlug } from "../api/jbl"
import { battingFromGames, pitchingFromGames } from "../components/jbl/stats"
import { filterRevealedGames, isGameTimeRevealed } from "../components/jbl/gameReveal"
import { POOL_VERSION, poolSnapshot, type PoolSnapshot } from "../components/jbl/pool"
import TeamOverview from "../components/jbl/TeamOverview"
import type { JblGameJson } from "../sim/jblJsonTypes"
import { jblThemeStyle, teamLogoUrl } from "../components/jbl/teamTheme"
import type { GameData, SimBatter, SimPitcher } from "../components/jbl/types"
import { JBL_TABS, leagueTabs } from "../config/leagueTabs"
import SeasonPicker from "../components/layout/SeasonPicker"
import { useJblSeason } from "../hooks/useJblSeason"
import { useKeepJblSeason } from "../hooks/useKeepJblSeason"
import { useResetOnChange } from "../hooks/useResetOnChange"
import { ALL_TEAMS } from "../sim/jblSeason"

export default function JBLTeamPage() {
  const { teamId } = useParams()
  const navigate = useNavigate()

  const [teams, setTeams] = useState<JblTeam[]>([])
  const [batters, setBatters] = useState<SimBatter[]>([])
  const [pitchers, setPitchers] = useState<SimPitcher[]>([])
  const [games, setGames] = useState<GameData[]>([])
  const [pool, setPool] = useState<PoolSnapshot | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  const { season, current, setSeason } = useJblSeason()
  const keepSeason = useKeepJblSeason()

  useResetOnChange([season, teamId], () => {
    setTeams([])
    setBatters([])
    setPitchers([])
    setGames([])
    setPool(null)
    setError("")
    setLoading(true)
  })

  useEffect(() => {
    if (season === null) return
    const year = season
    let cancelled = false

    async function load() {
      try {
        if (!(await getJblSeasonOverview(year)).played) return
        const { teams, visibleThrough } = await getJblData(undefined, year)
        const rawGames = filterRevealedGames(await getJblVisibleGames(visibleThrough, year, ALL_TEAMS.find((name) => jblTeamSlug(name) === teamId)))
        // League-wide numbers, for the club's ranks
        const file = await getJblPool(year)
        const snapshot = (file?.version === POOL_VERSION
          ? file.snapshots.find((candidate) => isGameTimeRevealed(candidate.through))
          : null) ?? poolSnapshot(filterRevealedGames(await getJblVisibleGames(visibleThrough, year)))
        if (cancelled) return
        setPool(snapshot)
        setTeams(teams)
        setBatters(battingFromGames(rawGames))
        setPitchers(pitchingFromGames(rawGames))
        setGames(rawGames as unknown as GameData[])
      } catch {
        if (!cancelled) setError("Failed to load this JBL team.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [season, teamId])

  const team = teams.find((candidate) => candidate.id === teamId) ?? null
  // Known even before the season's data arrives, so the header keeps its team
  const teamName = ALL_TEAMS.find((name) => jblTeamSlug(name) === teamId) ?? ""
  const handleChangeTeam = (name: string) => {
    if (name) navigate(keepSeason(`/jbl/teams/${jblTeamSlug(name)}`))
  }

  const teamBatters = useMemo(
    () => (team ? batters.filter((p) => p.team === team.name && p.name !== "Automatic Runner").sort((a, b) => a.name.localeCompare(b.name)) : []),
    [batters, team]
  )
  const teamPitchers = useMemo(
    () => (team ? pitchers.filter((p) => p.team === team.name).sort((a, b) => a.name.localeCompare(b.name)) : []),
    [pitchers, team]
  )
  const recentGames = useMemo(() => {
    if (!team) return []
    return games
      .filter((g) => g.away === team.name || g.home === team.name)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
  }, [games, team])

  return (
    <PageShell
      variant="jbl"
      style={jblThemeStyle(teamName)}
      headerProps={{
        teamName,
        teams: [...ALL_TEAMS].sort((a, b) => a.localeCompare(b)),
        seasonControl: season !== null && current !== null && (
          <SeasonPicker season={season} seasons={JBL_SEASONS} current={current} onChange={setSeason} />
        ),
        onChangeTeam: handleChangeTeam,
        placeholder: "Select a JBL team...",
      }}
      activeView="team"
      onChangeView={() => {}}
      tabs={leagueTabs(JBL_TABS, (view) =>
        view === "team" ? undefined : keepSeason(`/jbl?team=${encodeURIComponent(teamName)}&view=${view}`)
      )}
    >
      {loading && (
        <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
          Loading team...
        </div>
      )}

      {!loading && !error && !team && teamName && season && (
        <div className="mx-auto max-w-[1500px]">
          <TeamBanner name={teamName} season={season}>
            <p className="bg-white p-6 text-slate-700">No games have been played in {season} yet. Explore Team Identity for the club’s approach to the season.</p>
          </TeamBanner>
        </div>
      )}

      {!loading && (error || !teamName) && (
        <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">
          {error || "Team not found."}
        </div>
      )}

      {!loading && team && (
        <div className="mx-auto max-w-[1500px] space-y-5">
          <TeamBanner name={team.name} season={season ?? undefined}>
            <SeasonReport team={team} teams={teams} players={teamBatters.length + teamPitchers.length} recent={recentGames} />
          </TeamBanner>

          <div className="flex flex-wrap gap-2">
            {([["history", "History"], ["identity", "Team Identity"], ["business", "Business"], ["schedule", "Schedule"]] as const).map(([view, label]) => (
              <Link key={view} to={keepSeason(`/jbl?team=${encodeURIComponent(team.name)}&view=${view}`)} className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-slate-800 shadow-sm transition hover:shadow-md">
                {label} →
              </Link>
            ))}
          </div>

                <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    {season !== null && pool && (
                      <TeamOverview
                        team={team.name}
                        season={season}
                        batters={teamBatters}
                        pitchers={teamPitchers}
                        leagueBatters={pool.batters}
                        leaguePitchers={pool.pitchers}
                        games={games as unknown as JblGameJson[]}
                        divisionMates={teams.filter((t) => t.league === team.league && t.name !== team.name).map((t) => t.name)}
                      />
                    )}
                  </div>

                  <aside className="shrink-0 lg:w-80">
                    <div className="rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-4">
                      <h2 className="text-base font-bold text-gray-900">Recent Results</h2>
                      <p className="mt-0.5 text-xs text-gray-600">
                        Last {recentGames.length} completed games
                      </p>
                      <div className="mt-4 space-y-2">
                        {recentGames.map((game) => {
                          const isHome = game.home === team.name
                          const own = isHome ? game.finalScore.home : game.finalScore.away
                          const opp = isHome ? game.finalScore.away : game.finalScore.home
                          const opponent = isHome ? game.away : game.home
                          const result = own === opp ? "T" : own > opp ? "W" : "L"
                          return (
                            <Link
                              key={game.gameId}
                              to={keepSeason(`/jbl/games/${game.gameId}?team=${encodeURIComponent(team.name)}&date=${game.date}`)}
                              className="block rounded-xl bg-[#f7f8f3] px-3 py-3 transition hover:bg-[#eef0e9]"
                            >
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
                                <img className="size-8 object-contain" src={teamLogoUrl(opponent)} alt="" />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-gray-900">
                                    {isHome ? "vs" : "at"} {opponent}
                                  </p>
                                  <p className="text-xs text-gray-600">
                                    {new Date(`${game.date}T00:00:00`).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                    })}
                                  </p>
                                </div>
                                <span className="text-sm font-extrabold tabular-nums text-gray-700">
                                  {own}-{opp}
                                </span>
                              </div>
                            </Link>
                          )
                        })}
                        {recentGames.length === 0 && (
                          <p className="text-sm text-gray-600">No completed games yet.</p>
                        )}
                      </div>
                    </div>
                  </aside>
          </div>
        </div>
      )}
    </PageShell>
  )
}

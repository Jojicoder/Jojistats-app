import { formatInnings } from "../components/jbl/innings"
import { useEffect, useMemo, useState } from "react"
import ColorStatTile from "../components/ui/ColorStatTile"
import { TeamBanner, SeasonReport } from "../components/jbl/TeamProfile"
import { Link, useNavigate, useParams } from "react-router-dom"
import PageShell from "../components/layout/PageShell"
import { getJblData, getJblVisibleGames, type JblTeam, getJblSeasonOverview, JBL_SEASONS, jblTeamSlug } from "../api/jbl"
import { battingFromGames, fmtAvg, pitchingFromGames } from "../components/jbl/stats"
import { filterRevealedGames } from "../components/jbl/gameReveal"
import { jblThemeStyle, teamLogoUrl } from "../components/jbl/teamTheme"
import { getStatColor } from "../components/mlb/playerStats"
import type { GameData, SimBatter, SimPitcher } from "../components/jbl/types"
import { JBL_TABS, leagueTabs } from "../config/leagueTabs"
import SectionCard from "../components/ui/SectionCard"
import SeasonPicker from "../components/layout/SeasonPicker"
import { useJblSeason } from "../hooks/useJblSeason"
import { useKeepJblSeason } from "../hooks/useKeepJblSeason"
import { useResetOnChange } from "../hooks/useResetOnChange"
import { ALL_TEAMS } from "../sim/jblSeason"

function StatTile({ label, value }: { label: string; value: string }) {
  return <ColorStatTile label={label} value={value} color={getStatColor(label, value, "jbl")} />
}

// Weighted by playing time (PA / IP) since the sim only exports rate stats
// per player, not the underlying raw counts a true team total needs.
function weightedAvg(rows: { value: number; weight: number }[]) {
  const totalWeight = rows.reduce((sum, r) => sum + r.weight, 0)
  if (totalWeight <= 0) return 0
  return rows.reduce((sum, r) => sum + r.value * r.weight, 0) / totalWeight
}

export default function JBLTeamPage() {
  const { teamId } = useParams()
  const navigate = useNavigate()

  const [teams, setTeams] = useState<JblTeam[]>([])
  const [batters, setBatters] = useState<SimBatter[]>([])
  const [pitchers, setPitchers] = useState<SimPitcher[]>([])
  const [games, setGames] = useState<GameData[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  const { season, current, setSeason } = useJblSeason()
  const keepSeason = useKeepJblSeason()

  useResetOnChange([season, teamId], () => {
    setTeams([])
    setBatters([])
    setPitchers([])
    setGames([])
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
        if (cancelled) return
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
          {(() => {
            const rosterCount = teamBatters.length + teamPitchers.length

            const teamAvg = weightedAvg(teamBatters.map((p) => ({ value: p.avg, weight: p.pa })))
            const teamObp = weightedAvg(teamBatters.map((p) => ({ value: p.obp, weight: p.pa })))
            const teamOps = weightedAvg(teamBatters.map((p) => ({ value: p.ops, weight: p.pa })))
            const teamHr = teamBatters.reduce((sum, p) => sum + p.hr, 0)
            const teamRbi = teamBatters.reduce((sum, p) => sum + p.rbi, 0)

            const teamEra = weightedAvg(teamPitchers.map((p) => ({ value: p.era, weight: p.ip })))
            const teamWhip = weightedAvg(teamPitchers.map((p) => ({ value: p.whip, weight: p.ip })))
            const teamIp = teamPitchers.reduce((sum, p) => sum + p.ip, 0)
            const teamWins = teamPitchers.reduce((sum, p) => sum + p.w, 0)
            const teamSaves = teamPitchers.reduce((sum, p) => sum + p.sv, 0)

            return (
              <>
                <TeamBanner name={team.name} season={season ?? undefined}>
                  <SeasonReport team={team} teams={teams} players={rosterCount} recent={recentGames} />
                </TeamBanner>

                <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1 space-y-5">
                    <SectionCard title="Team Batting">
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
                        <StatTile label="AVG" value={fmtAvg(teamAvg)} />
                        <StatTile label="OBP" value={fmtAvg(teamObp)} />
                        <StatTile label="OPS" value={fmtAvg(teamOps)} />
                        <StatTile label="HR" value={String(teamHr)} />
                        <StatTile label="RBI" value={String(teamRbi)} />
                      </div>
                    </SectionCard>

                    <SectionCard title="Team Pitching">
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
                        <StatTile label="ERA" value={teamEra.toFixed(2)} />
                        <StatTile label="WHIP" value={teamWhip.toFixed(2)} />
                        <StatTile label="IP" value={formatInnings(teamIp)} />
                        <StatTile label="W" value={String(teamWins)} />
                        <StatTile label="SV" value={String(teamSaves)} />
                      </div>
                    </SectionCard>
                    <SectionCard title="Roster">
                      <div className="mt-4 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4">
                        {teamBatters.map((p) => (
                          <Link
                            key={`bat-${p.name}`}
                            to={keepSeason(`/jbl?team=${encodeURIComponent(team.name)}&view=players&player=${encodeURIComponent(p.name)}`)}
                            className="flex items-center gap-3 rounded-xl bg-[#f7f8f3] px-3 py-2.5 transition hover:bg-[#eef0e9] hover:shadow-sm"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-green-200 bg-green-50 text-xs font-bold text-green-900">
                              {p.position || "B"}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-gray-800">{p.name}</p>
                              <p className="text-xs text-gray-600">
                                {p.jerseyNumber ? `#${p.jerseyNumber} · ` : ""}
                                {p.position || "Batter"}
                              </p>
                            </div>
                          </Link>
                        ))}
                        {teamPitchers.map((p) => {
                          const role = p.role
                          return (
                            <Link
                              key={`pit-${p.name}`}
                              to={keepSeason(`/jbl?team=${encodeURIComponent(team.name)}&view=players&player=${encodeURIComponent(p.name)}`)}
                              className="flex items-center gap-3 rounded-xl bg-[#f7f8f3] px-3 py-2.5 transition hover:bg-[#eef0e9] hover:shadow-sm"
                            >
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-bold text-blue-900">
                                P
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-gray-800">{p.name}</p>
                                <p className="text-xs text-gray-600">
                                  {p.jerseyNumber ? `#${p.jerseyNumber} · ` : ""}
                                  {role}
                                </p>
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </SectionCard>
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
              </>
            )
          })()}
        </div>
      )}
    </PageShell>
  )
}

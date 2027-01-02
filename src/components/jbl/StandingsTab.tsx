import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getJblData, type JblStandingLeague } from "../../api/jbl"
import { ALL_TEAMS } from "../../sim/jblSeason"
import { fmtAvg } from "./stats"
import { teamBadge, teamColors, teamLogoUrl } from "./teamTheme"
import type { SimTeam } from "./types"
import { clubTones } from "./clubStyle"
import { compareRecord } from "./playoffs"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"

function sortStandingsTeams(teams: SimTeam[]) {
  const leagueOrder = new Map(ALL_TEAMS.map((team, index) => [team, index]))
  return [...teams].sort((a, b) => {
    if (a.hasStats !== b.hasStats) return a.hasStats ? -1 : 1
    if (b.pct !== a.pct) return b.pct - a.pct
    if (b.wins !== a.wins) return b.wins - a.wins
    return (leagueOrder.get(a.name) ?? 0) - (leagueOrder.get(b.name) ?? 0)
  })
}

function StandingsCard({
  title,
  teams,
  selectedTeamId,
}: {
  title: string
  teams: SimTeam[]
  selectedTeamId?: string
}) {
  const keepSeason = useKeepJblSeason()
  const sorted = sortStandingsTeams(teams)
  const leader = sorted.find((team) => team.hasStats)
  const second = sorted[1]
  const tones = clubTones(leader?.name ?? "")
  const gap = leader && second ? ((leader.wins - second.wins) + (second.losses - leader.losses)) / 2 : 0

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="relative overflow-hidden px-4 py-4 text-white" style={tones.band}>
        {leader && <img src={teamLogoUrl(leader.name)} alt="" className="pointer-events-none absolute -right-4 -top-6 h-36 w-36 object-contain opacity-25" />}
        <p className="text-xs font-bold uppercase tracking-[0.25em] opacity-75">{title}</p>
        {leader && (
          <div className="relative mt-2 flex items-center gap-3">
            <img src={teamLogoUrl(leader.name)} alt="" className="h-16 w-16 object-contain drop-shadow-lg" />
            <div>
              <p className="display-type text-2xl leading-tight">{leader.name}</p>
              <p className="display-type text-3xl leading-none" style={{ color: tones.glow }}>{leader.wins}–{leader.losses}</p>
            </div>
          </div>
        )}
        {leader && second?.hasStats && (
          <p className="mt-2 text-sm opacity-85">
            {leader.pct === second.pct ? "Tied for first by winning percentage" :
              gap > 0 ? `${gap} ${gap === 1 ? "game" : "games"} ahead` : "Ahead on win percentage"}
          </p>
        )}
      </div>
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-xs font-bold text-gray-400">
            <th className="px-2 pb-2 sm:px-3 text-left">Team</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">W</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">L</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">PCT</th>
            <th className="px-2 pb-2 sm:px-3 text-right">GB</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((team, index) => {
            const c = teamColors(team.name)
            const gamesBehind = leader && team.hasStats
              ? ((leader.wins - team.wins) + (team.losses - leader.losses)) / 2
              : 0
            const gb = !team.hasStats || index === 0 ? "—" : gamesBehind.toFixed(1)
            const isSelected = team.id === selectedTeamId

            return (
              <tr
                key={team.name}
                className={`border-b border-gray-50 last:border-0 ${
                  isSelected ? "border-l-4 border-l-green-900 bg-green-50" : ""
                }`}
              >
                <td className="px-2 py-3.5 sm:px-3" style={{ boxShadow: `inset 5px 0 0 ${clubTones(team.name).dark}` }}>
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    {teamBadge(team.name, "md")}
                    <Link
                      to={keepSeason(`/jbl/teams/${team.id}`)}
                      className="font-bold leading-tight hover:underline"
                      style={{ color: c.secondary }}
                    >
                      {team.name}
                    </Link>
                  </div>
                </td>
                <td className="px-1.5 py-3.5 text-right sm:px-2 font-mono font-semibold text-gray-700">{team.wins}</td>
                <td className="px-1.5 py-3.5 text-right sm:px-2 font-mono text-gray-500">{team.losses}</td>
                <td className="px-1.5 py-3.5 text-right sm:px-2 font-mono text-gray-500">
                  {team.hasStats ? fmtAvg(team.pct) : "—"}
                  <span className="mt-1 block h-1.5 w-12 rounded bg-slate-100 sm:ml-auto">
                    <span className="block h-1.5 rounded" style={{ width: `${team.pct * 100}%`, background: clubTones(team.name).dark }} />
                  </span>
                </td>
                <td className="px-2 py-3.5 sm:px-3 text-right font-mono text-gray-400">{gb}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
    </div>
  )
}

const WILD_CARD_SPOTS = 3

/** Division winners are not in this race; the best 3 of the rest qualify. */
function wildCardRace(standings: JblStandingLeague[]) {
  const rest = standings.flatMap((division) => {
    const ranked = [...division.teams].filter((team) => team.hasStats).sort(compareRecord)
    return ranked.slice(1)
  })
  rest.sort(compareRecord)
  const last = rest[WILD_CARD_SPOTS - 1]
  const firstOut = rest[WILD_CARD_SPOTS]
  return rest.map((team, index) => {
    // Ahead of the first team out (+) for qualifiers, behind the last qualifier otherwise.
    const ref = index < WILD_CARD_SPOTS ? firstOut : last
    const diff = ref ? ((team.wins - ref.wins) + (ref.losses - team.losses)) / 2 : 0
    const label = index === WILD_CARD_SPOTS - 1 && !ref ? "—" : index < WILD_CARD_SPOTS ? `+${diff.toFixed(1)}` : diff === 0 ? "—" : (-diff).toFixed(1)
    return { team, rank: index + 1, label }
  })
}

function WildCardCard({ standings, selectedTeamId }: { standings: JblStandingLeague[]; selectedTeamId?: string }) {
  const keepSeason = useKeepJblSeason()
  const race = wildCardRace(standings)
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 mx-auto max-w-4xl">
      <div className="px-4 py-3">
        <h3 className="jbl-section">Wild card race</h3>
        <p className="mt-1 text-xs text-gray-500">
          The line marks the final wild card spot. WCGB measures the gap to that team.
        </p>
      </div>
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-xs font-bold text-gray-400">
            <th className="w-8 px-2 pb-2 sm:px-4 text-left">#</th>
            <th className="pb-2 text-left">Team</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">W</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">L</th>
            <th className="px-1.5 pb-2 text-right sm:px-2">PCT</th>
            <th className="px-2 pb-2 sm:px-4 text-right">WCGB</th>
          </tr>
        </thead>
        <tbody>
          {race.map(({ team, rank, label }) => (
            <tr
              key={team.name}
              className={`border-b last:border-0 ${rank === WILD_CARD_SPOTS ? "border-gray-300" : "border-gray-50"} ${
                team.id === selectedTeamId ? "border-l-4 border-l-green-900 bg-green-50" : ""
              }`}
            >
              <td className="px-2 py-3 font-mono sm:px-4 text-xs text-gray-400" style={{ boxShadow: `inset 5px 0 0 ${clubTones(team.name).dark}` }}>{rank}</td>
              <td className="py-3">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <span className="hidden sm:inline-flex">{teamBadge(team.name, "lg")}</span>
                    <span className="inline-flex sm:hidden">{teamBadge(team.name, "md")}</span>
                  <Link
                    to={keepSeason(`/jbl/teams/${team.id}`)}
                    className="font-bold leading-tight hover:underline sm:truncate"
                    style={{ color: teamColors(team.name).secondary }}
                  >
                    {team.name}
                  </Link>
                  <span className="hidden text-xs text-gray-400 sm:inline">{team.league.replace(" Division", "")}</span>
                </div>
              </td>
              <td className="px-2 py-3 text-right font-mono font-semibold text-gray-700">{team.wins}</td>
              <td className="px-2 py-3 text-right font-mono text-gray-500">{team.losses}</td>
              <td className="px-2 py-3 text-right font-mono text-gray-500">{fmtAvg(team.pct)}</td>
              <td className="px-4 py-3 text-right font-mono text-gray-400">{label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}

export default function StandingsTab({
  selectedTeamId,
  season,
}: {
  selectedTeamId?: string
  season: number
}) {
  const [standings, setStandings] = useState<JblStandingLeague[] | null>(null)
  const [error, setError] = useState("")
  const [mode, setMode] = useState<"division" | "wildcard">("division")

  useEffect(() => {
    let cancelled = false
    getJblData(undefined, season)
      .then(({ standings }) => {
        if (!cancelled) setStandings(standings)
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load JBL standings.")
      })
    return () => {
      cancelled = true
    }
  }, [season])

  if (!standings && !error) return <div className="p-4 text-sm text-gray-500">Loading...</div>
  if (error) return <div className="rounded-2xl bg-white p-6 shadow-sm text-sm text-red-500">{error}</div>

  if (!standings || standings.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
        No JBL standings are available.
      </div>
    )
  }

  const toggle = (
    <div className="flex gap-2">
      {([["division", "Divisions"], ["wildcard", "Wild Card"]] as const).map(([key, label]) => (
        <button
          key={key}
          aria-pressed={mode === key}
          onClick={() => setMode(key)}
          className={`rounded-full px-4 py-1.5 text-sm font-bold ${mode === key ? "bg-green-900 text-white" : "bg-white text-gray-600 shadow-sm hover:bg-gray-50"}`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  if (mode === "wildcard") {
    return (
      <div className="space-y-4">
        {toggle}
        <WildCardCard standings={standings} selectedTeamId={selectedTeamId} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {toggle}
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
      {standings.map((league) => (
        <section key={league.name} className="min-w-0 space-y-3">
          <StandingsCard
            title={league.name}
            teams={league.teams}
            selectedTeamId={selectedTeamId}
          />
        </section>
      ))}
    </div>
    </div>
  )
}

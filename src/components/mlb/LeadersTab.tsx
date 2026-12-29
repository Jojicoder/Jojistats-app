import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { withSeason } from "./season"
import { getLeaders, MLB_SEASON, type LeaderCategory } from "../../api/mlb"
import { useResetOnChange } from "../../hooks/useResetOnChange"

const LABELS: Record<string, string> = {
  homeRuns: "Home runs",
  battingAverage: "Batting average",
  runsBattedIn: "RBI",
  stolenBases: "Stolen bases",
  hits: "Hits",
  onBasePlusSlugging: "OPS",
  earnedRunAverage: "ERA",
  strikeouts: "Strikeouts",
  wins: "Wins",
  saves: "Saves",
  walksAndHitsPerInningPitched: "WHIP",
  inningsPitched: "Innings pitched",
}

const logo = (id: number) => `https://www.mlbstatic.com/team-logos/${id}.svg`
const headshot = (id: number) =>
  `https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_96,q_auto:best/v1/people/${id}/headshot/67/current`

function LeaderCard({ category, year }: { category: LeaderCategory; year: number }) {
  const playerPath = (entry: LeaderCategory["entries"][number]) =>
    withSeason(`/mlb?view=players&teamId=${entry.teamId}&playerId=${entry.personId}`, year)
  const [top, ...rest] = category.entries
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="league-section px-4 pt-4">
        {LABELS[category.key] ?? category.key}
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <img src={headshot(top.personId)} alt="" className="h-14 w-14 rounded-full bg-gray-100 object-cover" loading="lazy" />
        <div className="min-w-0 flex-1">
          <Link to={playerPath(top)} className="display-type block text-xl leading-tight text-gray-900 hover:underline">{top.name}</Link>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <img src={logo(top.teamId)} alt="" className="h-4 w-4 object-contain" />
            <span className="truncate">{top.team}</span>
          </div>
        </div>
        <div className="text-3xl font-black tabular-nums text-gray-900">{top.value}</div>
      </div>
      <ul className="border-t border-gray-100">
        {rest.map((entry) => (
          <li key={entry.personId} className="flex items-center gap-2 px-4 py-1.5 text-xs">
            <span className="w-4 text-gray-400">{entry.rank}</span>
            <img src={logo(entry.teamId)} alt="" className="h-4 w-4 object-contain" />
            <Link to={playerPath(entry)} className="min-w-0 flex-1 truncate font-semibold text-gray-700 hover:underline">{entry.name}</Link>
            <span className="font-mono tabular-nums text-gray-600">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function LeadersTab({ season }: { season: number }) {
  const [filter, setFilter] = useState("All")
  const [data, setData] = useState<{ year: number; hitting: LeaderCategory[]; pitching: LeaderCategory[] } | null>(null)
  const [error, setError] = useState("")

  useResetOnChange([season], () => {
    setData(null)
    setError("")
  })

  useEffect(() => {
    let cancelled = false
    const load = async (year: number) => {
      const [hitting, pitching] = await Promise.all([getLeaders(year, "hitting"), getLeaders(year, "pitching")])
      return { year, hitting, pitching }
    }
    load(season)
      .then(async (found) => {
        // Early in a new year nothing has been played: show last season instead.
        const empty = found.hitting.length === 0 && found.pitching.length === 0
        const shown = empty && season === MLB_SEASON ? await load(season - 1) : found
        if (!cancelled) setData(shown)
      })
      .catch(() => !cancelled && setError("Failed to load the league leaders."))
    return () => {
      cancelled = true
    }
  }, [season])

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {["All", "Batting", "Pitching"].map(label => (
          <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
            className={`rounded-full px-4 py-1.5 text-sm ${filter === label ? "bg-green-900" : "bg-white hover:bg-slate-100"}`}>{label}</button>
        ))}
      </div>
      {data && data.year !== season && <p className="text-xs text-gray-600">No games have been played in {season} yet. Showing {data.year}.</p>}

      {error && <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">{error}</div>}
      {!error && !data && <div className="p-4 text-sm text-gray-500">Loading...</div>}

      {data &&
        ([
          ["Batting", data.hitting],
          ["Pitching", data.pitching],
        ] as const).filter(([title]) => filter === "All" || filter === title).map(([title, categories]) => (
          <section key={title} className="space-y-3">
            <h3 className="league-section">{title}</h3>
            {categories.length === 0 ? (
              <p className="text-sm text-gray-500">No data yet.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {categories.map((category) => (
                  <LeaderCard key={category.key} category={category} year={data.year} />
                ))}
              </div>
            )}
          </section>
        ))}
    </div>
  )
}

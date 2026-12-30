import PlayerPortrait from "./PlayerPortrait"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { getJblStats, jblTeamSlug, type JblSeasonStats } from "../../api/jbl"
import { teamColors } from "./teamTheme"
import { leaderBoards, type Board } from "./leaderBoards"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"

function LeaderCard({ board, season }: { board: Board; season: number }) {
  const keepSeason = useKeepJblSeason()
  const [first, ...rest] = board.entries
  if (!first) return null
  const color = teamColors(first.team).primary
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="px-4 pt-3 jbl-section">{board.label}</div>
      <div className="flex items-center gap-3 px-4 py-3" style={{ borderLeft: `4px solid ${color}` }}>
        <PlayerPortrait team={first.team} name={first.name} season={season} size="leader" />
        <div className="min-w-0 flex-1">
          <Link className="display-type block text-xl leading-tight text-slate-900 hover:underline" to={keepSeason(`/jbl?view=players&team=${encodeURIComponent(first.team)}&player=${encodeURIComponent(first.name)}`)}>{first.name}</Link>
          <Link to={keepSeason(`/jbl/teams/${jblTeamSlug(first.team)}`)} className="truncate text-xs text-gray-500 hover:underline">
            {first.team}
          </Link>
        </div>
        <div className="text-3xl font-black tabular-nums text-gray-900">{first.value}</div>
      </div>
      <ul className="border-t border-gray-100">
        {rest.map((entry, index) => (
          <li key={`${entry.team}:${entry.name}`} className="flex items-center gap-2 px-4 py-1.5 text-xs">
            <span className="w-4 text-gray-400">{index + 2}</span>
            <Link className="min-w-0 flex-1 truncate font-semibold text-gray-700 hover:underline" to={keepSeason(`/jbl?view=players&team=${encodeURIComponent(entry.team)}&player=${encodeURIComponent(entry.name)}`)}>
              {entry.name} <span className="font-normal text-gray-400">· {entry.team}</span>
            </Link>
            <span className="font-mono tabular-nums text-gray-600">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function LeadersTab({ season }: { season: number }) {
  const [category, setCategory] = useState("All")
  const [stats, setStats] = useState<JblSeasonStats | null | undefined>(undefined)

  useEffect(() => {
    getJblStats(season).then(setStats).catch(() => setStats(null))
  }, [season])

  const data = useMemo(() => (stats ? leaderBoards(stats) : null), [stats])

  if (stats === undefined) return <div className="p-4 text-sm text-gray-500">Loading...</div>
  if (!stats || !data) {
    return <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">League leaders are not available yet.</div>
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
        <div className="mb-3 flex gap-2">
          {["All", "Batting", "Pitching"].map(label => (
            <button key={label} aria-pressed={category === label} onClick={() => setCategory(label)}
              className={`rounded-full px-4 py-1.5 text-sm ${category === label ? "bg-green-900" : "bg-slate-100 hover:bg-slate-200"}`}>{label}</button>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          Through {stats.throughDate} · {stats.gamesPlayed} games. Rate stats need {stats.qualifying.pa} plate appearances
          (batting) or {Math.floor(stats.qualifying.outs / 3)} innings (pitching).
        </p>
      </div>
      {([["Batting", data.batting], ["Pitching", data.pitching]] as const).filter(([title]) => category === "All" || category === title).map(([title, list]) => (
        <section key={title} className="space-y-3">
          <h3 className="jbl-section">{title}</h3>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((board) => (
              <LeaderCard key={board.key} board={board} season={season} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

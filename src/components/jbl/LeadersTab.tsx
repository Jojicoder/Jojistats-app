import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { getJblStats, jblTeamSlug, type JblSeasonStats } from "../../api/jbl"
import { teamBadge, teamColors } from "./teamTheme"
import { leaderBoards, type Board } from "./leaderBoards"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"

function LeaderCard({ board }: { board: Board }) {
  const keepSeason = useKeepJblSeason()
  const [first, ...rest] = board.entries
  if (!first) return null
  const color = teamColors(first.team).primary
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="px-4 pt-3 text-[10px] font-black uppercase tracking-widest text-green-900">{board.label}</div>
      <div className="flex items-center gap-3 px-4 py-3" style={{ borderLeft: `4px solid ${color}` }}>
        {teamBadge(first.team, "xl")}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-black text-gray-900">{first.name}</div>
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
            <span className="min-w-0 flex-1 truncate font-semibold text-gray-700">
              {entry.name} <span className="font-normal text-gray-400">· {entry.team}</span>
            </span>
            <span className="font-mono tabular-nums text-gray-600">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function LeadersTab({ season }: { season: number }) {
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
        <h2 className="text-xs font-black uppercase tracking-widest text-green-900">{stats.season} JBL League Leaders</h2>
        <p className="mt-1 text-xs text-gray-500">
          Through {stats.throughDate} · {stats.gamesPlayed} games. Rate stats need {stats.qualifying.pa} plate appearances
          (batting) or {Math.floor(stats.qualifying.outs / 3)} innings (pitching).
        </p>
      </div>
      {([["Batting", data.batting], ["Pitching", data.pitching]] as const).map(([title, list]) => (
        <section key={title} className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">{title}</h3>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((board) => (
              <LeaderCard key={board.key} board={board} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

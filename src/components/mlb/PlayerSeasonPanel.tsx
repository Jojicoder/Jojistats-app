import { useEffect, useState } from "react"
import { getPlayerSeasonStats, type PlayerSeasonStats } from "../../api/mlb"
import { PlayerHeadshot } from "./MLBPlayerHeadshot"

const HITTING: [string, string][] = [
  ["G", "gamesPlayed"], ["AB", "atBats"], ["H", "hits"], ["HR", "homeRuns"], ["RBI", "rbi"],
  ["SB", "stolenBases"], ["AVG", "avg"], ["OBP", "obp"], ["SLG", "slg"], ["OPS", "ops"],
]
const PITCHING: [string, string][] = [
  ["G", "gamesPlayed"], ["GS", "gamesStarted"], ["W", "wins"], ["L", "losses"], ["SV", "saves"],
  ["IP", "inningsPitched"], ["SO", "strikeOuts"], ["BB", "baseOnBalls"], ["ERA", "era"], ["WHIP", "whip"],
]

function StatGrid({ title, columns, stat }: { title: string; columns: [string, string][]; stat: Record<string, unknown> }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-widest text-gray-400">{title}</p>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {columns.map(([label, key]) => (
          <div key={key} className="rounded-xl bg-[#f7f8f3] p-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
            <p className="mt-1 text-base font-extrabold text-gray-900">{String(stat[key] ?? "—")}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

type Props = {
  playerId: number
  name: string
  teamId: number
  season: number
  onClose: () => void
}

/** One player's numbers for the season being viewed. Mount with `key={playerId}`. */
export default function PlayerSeasonPanel({ playerId, name, teamId, season, onClose }: Props) {
  const [stats, setStats] = useState<PlayerSeasonStats | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    getPlayerSeasonStats(playerId, season, teamId)
      .then((result) => !cancelled && setStats(result))
      .catch(() => !cancelled && setError("Failed to load this player's stats."))
    return () => {
      cancelled = true
    }
  }, [playerId, season, teamId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${name} ${season} stats`}
        className="max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <PlayerHeadshot id={playerId} name={name} className="h-16 w-16 shrink-0 rounded-full bg-gray-100 object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold text-gray-900">{name}</p>
            <p className="text-xs font-semibold text-gray-500">{season} season</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-600 hover:bg-gray-50">
            Close
          </button>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {!error && !stats && <p className="text-sm text-gray-500">Loading...</p>}
        {stats && !stats.hitting && !stats.pitching && <p className="text-sm text-gray-500">No stats recorded for this season.</p>}
        {stats?.hitting && <StatGrid title="Batting" columns={HITTING} stat={stats.hitting} />}
        {stats?.pitching && <StatGrid title="Pitching" columns={PITCHING} stat={stats.pitching} />}
        {stats?.otherTeams && <p className="text-xs text-gray-400">Numbers are for this team only. The player also played elsewhere that season.</p>}
      </div>
    </div>
  )
}

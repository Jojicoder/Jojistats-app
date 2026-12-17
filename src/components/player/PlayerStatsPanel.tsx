import type { ReactNode } from "react"
import type { Player, SavedBattingGameEntry, SavedPitchingGameEntry } from "../../types"

type Mode = "batting" | "pitching"
type PanelProps = {
  player: Player
  mode: Mode
  onModeChange?: (mode: Mode) => void
  selectedEntry: SavedBattingGameEntry | SavedPitchingGameEntry | null
  onClear: () => void
  summary: [string, number | string][]
  children: ReactNode
}

export function PlayerStatsPanel({
  player, mode, onModeChange, selectedEntry, onClear, summary, children,
}: PanelProps) {
  const role = player.pitchingRole === "starter" ? "SP" : player.pitchingRole === "closer" ? "CL" : "RP"
  const positions = player.positions.map(p => p === "P" ? `P / ${role}` : p).join(", ")

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="scoreboard border-b-[3px] border-[#ce392d] p-3 text-[#fff4db] sm:px-5 sm:py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {player.jerseyNumber != null && (
              <span className="display-type shrink-0 rounded-lg border border-white/30 bg-white/10 px-3 py-1 text-3xl">
                #{player.jerseyNumber}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest text-green-100">
                My Stats{positions && ` · ${positions}`}
              </p>
              <h1 className="break-words text-2xl font-extrabold leading-tight">{player.name}</h1>
            </div>
          </div>
          {onModeChange && (
            <div className="grid shrink-0 grid-cols-2 rounded-xl bg-black/25 p-1">
              {(["batting", "pitching"] as const).map(option => (
                <button key={option} type="button" aria-pressed={mode === option}
                  onClick={() => onModeChange(option)}
                  className={`rounded-lg px-4 py-2 text-sm transition ${mode === option ? "bg-[#fff4db] text-[#0c462e]" : "text-white hover:bg-white/10"}`}>
                  {option === "batting" ? "Batting" : "Pitching"}
                </button>
              ))}
            </div>
          )}
        </div>
        {selectedEntry && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm">
            <span className="break-words">Showing {selectedEntry.gameMeta.date} vs {selectedEntry.gameMeta.opponent}</span>
            <button type="button" onClick={onClear} className="rounded-md bg-white px-3 py-1 text-xs text-[#0c462e]">Clear</button>
          </div>
        )}
        <dl className="mt-3 grid grid-cols-4 divide-x divide-white/20 border-t border-white/20 pt-3 text-center">
          {summary.map(([label, value]) => (
            <div key={label} className="flex flex-col items-center justify-center gap-1 sm:flex-row sm:gap-3">
              <dt className="text-xs uppercase tracking-wide text-green-100">{label}</dt>
              <dd className="text-2xl font-extrabold leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ul className={`grid grid-cols-2 gap-2 p-2 sm:gap-3 sm:p-4 ${mode === "batting" ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        {children}
      </ul>
    </section>
  )
}

type CardProps = {
  label: string
  value: string
  description: string
  colors: { bg: string; label: string; value: string }
  team?: string
}

export function PlayerStatCard({ label, value, description, colors, team }: CardProps) {
  return (
    <li className={`min-w-0 rounded-xl px-3 py-2.5 ring-1 ring-black/5 ${colors.bg}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-1">
        <p className={`text-sm uppercase tracking-wide ${colors.label === "text-gray-400" ? "text-gray-600" : colors.label}`}>{label}</p>
        <p className={`text-2xl font-extrabold tabular-nums ${colors.value}`}>{value}</p>
      </div>
      <p className="mt-1 text-xs text-gray-600">{description}</p>
      {team && <p className="mt-1 text-xs font-medium text-gray-600">Team {team}</p>}
    </li>
  )
}

import { useEffect, useState } from "react"
import { getPercentiles, type PercentileRow } from "../../api/savant"

const HITTING: [string, string][] = [
  ["xwoba", "xwOBA"],
  ["xba", "Expected AVG"],
  ["xslg", "Expected SLG"],
  ["exit_velocity", "Exit Velocity"],
  ["max_ev", "Max Exit Velocity"],
  ["brl_percent", "Barrel %"],
  ["hard_hit_percent", "Hard-Hit %"],
  ["bat_speed", "Bat Speed"],
  ["chase_percent", "Chase %"],
  ["whiff_percent", "Whiff %"],
  ["k_percent", "K %"],
  ["bb_percent", "BB %"],
  ["sprint_speed", "Sprint Speed"],
  ["oaa", "Outs Above Average"],
  ["arm_strength", "Arm Strength"],
]

const PITCHING: [string, string][] = [
  ["xera", "Expected ERA"],
  ["xba", "Expected AVG Against"],
  ["fb_velocity", "Fastball Velocity"],
  ["fb_spin", "Fastball Spin"],
  ["curve_spin", "Curveball Spin"],
  ["exit_velocity", "Exit Velocity Against"],
  ["brl_percent", "Barrel %"],
  ["hard_hit_percent", "Hard-Hit %"],
  ["chase_percent", "Chase %"],
  ["whiff_percent", "Whiff %"],
  ["k_percent", "K %"],
  ["bb_percent", "BB %"],
]

// Blue for poor, grey for average, red for elite, as on Baseball Savant
function barColor(value: number) {
  const distance = Math.abs(value - 50) / 50
  const hue = value >= 50 ? 355 : 217
  return `hsl(${hue} ${Math.round(12 + distance * 66)}% ${Math.round(62 - distance * 16)}%)`
}

type PercentileBarsProps = {
  playerId: number
  mode: "hitting" | "pitching"
  season: number
}

export default function PercentileBars({ playerId, mode, season }: PercentileBarsProps) {
  const request = `${playerId}-${mode}-${season}`
  const [result, setResult] = useState<{ request: string; row: PercentileRow | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    getPercentiles(playerId, mode === "hitting" ? "batter" : "pitcher", season)
      .then((row) => !cancelled && setResult({ request, row }))
      .catch(() => !cancelled && setResult({ request, row: null }))
    return () => {
      cancelled = true
    }
  }, [playerId, mode, season, request])

  const row = result?.request === request ? result.row : null
  if (!row) return null

  const metrics = (mode === "hitting" ? HITTING : PITCHING).flatMap(([key, label]) =>
    row[key]?.trim() && Number.isFinite(Number(row[key])) ? [{ key, label, value: Number(row[key]) }] : []
  )

  return (
    <PercentileList
      metrics={metrics}
      note={`MLB percentiles · ${season} · All teams · 100 is highest · Baseball Savant`}
      className={mode === "pitching" ? "col-span-full" : ""}
    />
  )
}

type PercentileListProps = {
  metrics: { key: string; label: string; value: number }[]
  note: string
  className?: string
}

export function PercentileList({ metrics, note, className = "" }: PercentileListProps) {
  if (metrics.length === 0) return null

  const ordered = [...metrics].sort((a, b) => b.value - a.value)
  const high = ordered[0]
  const low = ordered[ordered.length - 1]

  return (
    <section className={`@container min-w-0 rounded-2xl bg-white p-4 shadow-sm ${className}`}>
      <p className="text-xs font-bold uppercase tracking-widest text-green-700">Percentile Rankings</p>
      <p className="mt-0.5 text-xs text-gray-600">
        {note}
      </p>
      {high.value > low.value && (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <span>Highest rank · <b className="text-gray-900">{high.label} {high.value}</b></span>
          <span>Lowest rank · <b className="text-gray-900">{low.label} {low.value}</b></span>
        </div>
      )}
      <ul
        className="mt-4 grid gap-x-8 gap-y-2 @min-[560px]:grid-cols-2 @min-[850px]:grid-cols-3"
        style={{ fontFamily: '"Barlow Condensed", Impact, sans-serif', fontSizeAdjust: 0.56 }}
      >
        {metrics.map(({ key, label, value }) => (
          <li key={key} className="flex items-center gap-3">
            <span className="w-32 shrink-0 text-sm font-semibold text-gray-700">{label}</span>
            <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.max(value, 2)}%`, backgroundColor: barColor(value) }}
              />
            </span>
            <span className="w-8 shrink-0 text-right text-sm font-extrabold tabular-nums text-gray-900">{value}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

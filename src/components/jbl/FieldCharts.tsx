import { useState } from "react"
import type { BattedBall, Side, ZoneCell } from "./analysis"

function Choices<T extends string>({ options, value, onChange }: {
  options: [T, string][]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-1">
      {options.map(([option, label]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold ${value === option ? "bg-green-900 text-white" : "bg-slate-100 text-slate-600"}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// ── Spray chart ──────────────────────────────────────────────────────────

const KINDS: [bases: number, label: string, color: string][] = [
  [0, "Out", "#94a3b8"],
  [1, "Single", "#16a34a"],
  [2, "Double", "#2563eb"],
  [3, "Triple", "#9333ea"],
  [4, "Home run", "#dc2626"],
]

const HOME = { x: 300, y: 480 }
const corner = (feet: number) => feet * Math.SQRT1_2
const arc = (feet: number) =>
  `M${HOME.x - corner(feet)} ${HOME.y - corner(feet)}A${feet} ${feet} 0 0 1 ${HOME.x + corner(feet)} ${HOME.y - corner(feet)}`

export function SprayChart({ balls, side }: { balls: BattedBall[]; side: Side }) {
  const [filter, setFilter] = useState<"all" | "hits">("all")
  const shown = filter === "all" ? balls : balls.filter((ball) => ball.bases > 0)

  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Spray chart</h2>
      <p className="mt-1 text-xs text-gray-600">
        {side === "batting" ? "Where this hitter's balls landed." : "Where balls hit off this pitcher landed."} {shown.length} balls.
      </p>
      <Choices options={[["all", "All balls"], ["hits", "Hits only"]]} value={filter} onChange={setFilter} />
      <svg viewBox="0 0 600 500" role="img" aria-label={`Spray chart of ${shown.length} batted balls`} className="mt-3 w-full">
        <path d={`M${HOME.x} ${HOME.y}L${HOME.x - corner(420)} ${HOME.y - corner(420)}M${HOME.x} ${HOME.y}L${HOME.x + corner(420)} ${HOME.y - corner(420)}`} stroke="#cbd5e1" strokeWidth="2" fill="none" />
        {[200, 300, 400].map((feet) => (
          <g key={feet}>
            <path d={arc(feet)} stroke="#e2e8f0" strokeWidth="2" strokeDasharray="6 6" fill="none" />
            <text x={HOME.x} y={HOME.y - feet - 5} textAnchor="middle" fontSize="14" fill="#94a3b8">{feet} ft</text>
          </g>
        ))}
        {/* 90 ft base paths */}
        <path d={`M${HOME.x} ${HOME.y}l63.6 -63.6l-63.6 -63.6l-63.6 63.6Z`} stroke="#cbd5e1" strokeWidth="2" fill="#f7f8f3" />
        {/* hits last, so outs never hide them */}
        {[...shown].sort((a, b) => a.bases - b.bases).map((ball, index) => (
          <circle
            key={index}
            cx={HOME.x + ball.x}
            cy={HOME.y - ball.y}
            r={ball.bases ? 4.5 : 3}
            fill={KINDS[ball.bases][2]}
            fillOpacity={ball.bases ? 0.85 : 0.5}
          />
        ))}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
        {KINDS.filter(([bases]) => filter === "all" || bases > 0).map(([bases, label, color]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            {label} {balls.filter((ball) => ball.bases === bases).length}
          </li>
        ))}
      </ul>
    </section>
  )
}

// ── Zone heat map ────────────────────────────────────────────────────────

type Metric = "avg" | "swing" | "whiff" | "location"

// Smallest sample a cell needs before its rate is shown
const RATE: Record<Metric, (cell: ZoneCell, total: number) => number | null> = {
  avg: (c) => (c.atBats >= 5 ? c.hits / c.atBats : null),
  swing: (c) => (c.pitches >= 10 ? c.swings / c.pitches : null),
  whiff: (c) => (c.swings >= 10 ? c.whiffs / c.swings : null),
  location: (c, total) => (total ? c.pitches / total : null),
}

export function ZoneHeatMap({ grid, side }: { grid: ZoneCell[][]; side: Side }) {
  const [metric, setMetric] = useState<Metric>(side === "batting" ? "avg" : "location")
  const total = grid.flat().reduce((sum, cell) => sum + cell.pitches, 0)
  const values = grid.map((row) => row.map((cell) => RATE[metric](cell, total)))
  const known = values.flat().filter((value): value is number => value != null)
  const low = Math.min(...known)
  const high = Math.max(...known)

  // Blue for the low end, red for the high end, like the percentile bars
  const color = (value: number) => {
    const rank = high > low ? (value - low) / (high - low) : 0.5
    return `hsl(${rank >= 0.5 ? 355 : 217} 70% ${96 - Math.abs(rank - 0.5) * 76}%)`
  }

  const options: [Metric, string][] = [
    side === "batting" ? ["avg", "AVG"] : ["location", "Location"],
    ["swing", "Swing %"],
    ["whiff", "Whiff %"],
  ]

  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Zone heat map</h2>
      <p className="mt-1 text-xs text-gray-600">Catcher's view · {total} pitches · The bold box is the strike zone.</p>
      <Choices options={options} value={metric} onChange={setMetric} />
      <div className="relative mx-auto mt-3 grid max-w-xs grid-cols-5 gap-0.5">
        {values.flatMap((row, r) =>
          row.map((value, c) => {
            const strong = value != null && high > low && Math.abs((value - low) / (high - low) - 0.5) > 0.3
            return (
              <div
                key={`${r}-${c}`}
                className={`flex aspect-square items-center justify-center rounded text-xs font-bold tabular-nums ${value == null ? "bg-slate-50 text-slate-300" : strong ? "text-white" : "text-slate-800"}`}
                style={value == null ? undefined : { backgroundColor: color(value) }}
              >
                {value == null ? "—" : metric === "avg" ? value.toFixed(3).replace(/^0/, "") : `${Math.round(value * 100)}%`}
              </div>
            )
          })
        )}
        <div aria-hidden="true" className="pointer-events-none absolute top-1/5 right-1/5 bottom-1/5 left-1/5 rounded border-2 border-slate-900" />
      </div>
      <p className="mt-3 text-xs leading-5 text-gray-600">
        {metric === "avg" ? "AVG by the last pitch of each at-bat. — means fewer than 5 at-bats."
          : metric === "location" ? "Share of all pitches thrown to each spot."
          : metric === "swing" ? "Swings per pitch. — means fewer than 10 pitches."
          : "Misses per swing. — means fewer than 10 swings."}
      </p>
    </section>
  )
}

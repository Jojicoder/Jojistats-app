import type { PlayerSplits } from "../../api/mlb"
import type { GameLogSplit } from "./types"
import { buildHittingPoints, buildPitchingPoints, fmtR } from "./MLBTrendChartUtils"

type Props = {
  mode: "hitting" | "pitching"
  splits: PlayerSplits | null
}

function rate(value: unknown) {
  return value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value)
}

function recentRate(log: GameLogSplit[], hitting: boolean) {
  const recent = log.slice(-15)
  if (hitting) {
    if (!recent.some(game => game.stat.atBats)) return null
    return buildHittingPoints(recent).at(-1)?.ops ?? null
  }
  const last = buildPitchingPoints(recent).at(-1)
  return last?.ip ? last.era : null
}

export function PlayerSummary({ mode, splits, stats, log }: Props & {
  stats: Record<string, unknown>
  log: GameLogSplit[]
}) {
  const hitting = mode === "hitting"
  const season = rate(hitting ? stats.ops : stats.era)
  const recent = log.length > 15 ? recentRate(log, hitting) : season
  const format = (value: number) => hitting ? fmtR(value) : value.toFixed(2)
  const delta = recent != null && season != null && log.length > 15
    ? Number(format(recent)) - Number(format(season)) : null
  const better = delta != null && (hitting ? delta > 0 : delta < 0)
  const splitMetric = hitting ? "OPS" : "OPS allowed"

  function matchup(title: string, a: keyof PlayerSplits, b: keyof PlayerSplits, labels: [string, string]) {
    const values = [a, b].map(key => {
      const row = splits?.[key]
      return row?.atBats === 0 ? null : rate(row?.ops)
    })
    const [left, right] = values
    const best = left == null || right == null || left === right
      ? null
      : hitting ? Math.max(left, right) : Math.min(left, right)
    return (
      <div className="px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-widest text-white/85">{title} · {splitMetric}</p>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          {values.map((v, i) => (
            <span key={labels[i]} className="flex items-baseline gap-1.5 text-xs">
              {labels[i]}
              <strong className={`text-xl font-bold ${best != null && best === v ? "text-amber-200" : ""}`}>{v == null ? "—" : fmtR(v)}</strong>
            </span>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div aria-label="Player analysis" role="group" className="scoreboard player-summary mt-4 grid divide-y divide-white/20 rounded-xl text-white @min-[690px]:grid-cols-3 @min-[690px]:divide-x @min-[690px]:divide-y-0">
      <div className="px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-widest text-white/85">
          {log.length > 15 ? "Last 15 games" : "Season"} · {hitting ? "OPS" : "ERA"}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-xl font-bold">{recent == null ? "—" : format(recent)}</strong>
          {delta != null && (
            <span className={`text-xs ${better ? "text-amber-200" : "text-white"}`}>
              {delta > 0 ? "+" : ""}{delta.toFixed(hitting ? 3 : 2)} vs season
            </span>
          )}
        </div>
      </div>
      {matchup("Matchup", "vr", "vl", hitting ? ["vs RHP", "vs LHP"] : ["vs RHB", "vs LHB"])}
      {matchup("Venue", "h", "a", ["Home", "Away"])}
    </div>
  )
}

export function SplitStats({ mode, splits }: Props) {
  const hitting = mode === "hitting"
  const labels: Record<keyof PlayerSplits, string> = {
    vr: hitting ? "vs RHP" : "vs RHB", vl: hitting ? "vs LHP" : "vs LHB",
    h: "Home", a: "Away", risp: "RISP",
  }
  const columns = ["Split", hitting ? "PA" : "BF", "AVG", "OPS", "HR", "BB", "SO"]
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Season splits</h2>
      <p className="mt-1 text-xs text-gray-600">
        {hitting ? "Batting by pitcher hand, venue and situation." : "Opponent batting by hitter hand, venue and situation. Lower OPS is better."}
      </p>
      {!splits || !Object.keys(splits).length ? (
        <p className="mt-4 text-sm text-gray-500">{splits ? "No splits available for this season." : "Loading splits…"}</p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
              <thead>
                <tr className="bg-[#f7f8f3] text-gray-600">
                  {columns.map(col => <th key={col} scope="col" className="px-1 sm:px-1.5 py-2 first:text-left">{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {(Object.keys(labels) as (keyof PlayerSplits)[]).map(key => {
                  const row = splits[key]
                  const metrics = [
                    hitting ? row?.plateAppearances : row?.battersFaced,
                    row?.atBats === 0 ? null : row?.avg, row?.atBats === 0 ? null : row?.ops,
                    row?.homeRuns, row?.baseOnBalls, row?.strikeOuts,
                  ]
                  return (
                    <tr key={key} className="border-b border-gray-100 text-gray-800 hover:bg-green-50">
                      <th scope="row" className="px-1 sm:px-1.5 py-3 text-left">{labels[key]}</th>
                      {metrics.map((value, i) => (
                        <td key={columns[i + 1]} className={`px-1 sm:px-1.5 ${i === 2 ? "bg-green-50 text-green-900" : ""}`}>{value ?? "—"}</td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-gray-600">
            {hitting ? "PA = plate appearances" : "BF = batters faced"} · RISP = runners in scoring position
          </p>
        </>
      )}
    </section>
  )
}

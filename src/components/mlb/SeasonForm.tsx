import type { MLBGame } from "./types"

export default function SeasonForm({ games, teamId }: { games: MLBGame[]; teamId: number }) {
  const scores = games.flatMap(({teams: {home, away}}) => {
    if (home.score == null || away.score == null) return []
    return [home.team.id === teamId ? home.score - away.score : away.score - home.score]
  })
  if (!scores.length) return null

  const recent = scores.slice(0, 8).reverse()
  const record = (margins: number[]) => {
    const ties = margins.filter(n => n === 0).length
    return `${margins.filter(n => n > 0).length}–${margins.filter(n => n < 0).length}${ties ? `–${ties}` : ""}`
  }
  const differential = scores.reduce((sum, n) => sum + n, 0)
  const close = scores.filter(n => Math.abs(n) === 1)
  return (
    <section className="grid gap-5 rounded-2xl bg-white p-5 shadow-sm md:grid-cols-2">
      <dl className="grid grid-cols-2 items-center divide-x divide-slate-200 text-center">
        <div>
          <dt className="text-xs uppercase tracking-widest text-slate-600">Run differential</dt>
          <dd className="display-type text-4xl text-green-900">{differential > 0 ? "+" : ""}{differential}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-widest text-slate-600">One-run games</dt>
          <dd className="display-type text-4xl text-green-900">{close.length ? record(close) : "—"}</dd>
        </div>
      </dl>
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-xl">Last {recent.length} {recent.length === 1 ? "game" : "games"} · {record(recent)}</h2>
          <span className="text-xs text-slate-600">Latest →</span>
        </div>
        <div className="flex gap-1.5">
          {recent.map((margin, index) => (
            <span key={index} className={`display-type flex-1 rounded-md py-1 text-center text-xl ${margin > 0 ? "bg-emerald-100 text-emerald-900" : margin < 0 ? "bg-red-100 text-red-800" : "bg-slate-100"}`}>
              {margin > 0 ? "W" : margin < 0 ? "L" : "T"}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

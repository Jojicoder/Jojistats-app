import { brands } from "../record/sponsorBoards"
import { cityOf } from "./economy"
import { planFor, PLAN_LABELS } from "./economyPlan"
import type { Market } from "./marketData"
import { moveOver, type Quote } from "./market"
import type { CompanyId } from "./companies"

const day = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

export function Change({ value }: { value: number }) {
  const flat = Math.abs(value) < 0.0005
  return (
    <span className={`font-mono font-bold ${flat ? "text-slate-500" : value > 0 ? "text-emerald-700" : "text-red-700"}`}>
      {flat ? "±" : value > 0 ? "▲" : "▼"} {Math.abs(value * 100).toFixed(1)}%
    </span>
  )
}

export function PriceChart({ quotes }: { quotes: Quote[] }) {
  if (quotes.length < 2) return null
  const prices = quotes.map((q) => q.price)
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const points = prices.map((p, i) => `${(i / (prices.length - 1)) * 600},${150 - ((p - low) / (high - low || 1)) * 140 - 5}`).join(" ")
  const up = prices.at(-1)! >= prices[0]
  return (
    <figure className="mt-3">
      <svg viewBox="0 0 600 150" className="h-40 w-full" preserveAspectRatio="none" role="img" aria-label={`Share price from $${prices[0].toFixed(2)} to $${prices.at(-1)!.toFixed(2)}`}>
        <polyline points={points} fill="none" stroke={up ? "#15803d" : "#b91c1c"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="flex justify-between text-xs text-slate-500">
        <span>{day(quotes[0].date)}</span>
        <span>low ${low.toFixed(2)} · high ${high.toFixed(2)}</span>
        <span>{day(quotes.at(-1)!.date)}</span>
      </figcaption>
    </figure>
  )
}

/** The state of the world above the company list. */
export function EconomyBoard({ market, onOpen }: { market: Market; onOpen: (id: CompanyId) => void }) {
  const { economy, quotes, today } = market
  const plan = planFor(Number(today.slice(0, 4)))
  const movers = [...quotes].map(([id, list]) => ({ id, move: moveOver(list, 5), price: list.at(-1)?.price ?? 0 }))
    .sort((a, b) => b.move - a.move)
  const cities = [...economy.cities].sort((a, b) => b[1] - a[1])
  const recent = economy.events.slice(-4).reverse()

  return (
    <section className="mb-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-900 px-4 py-2.5 text-white">
        <p className="text-sm font-extrabold uppercase tracking-widest">JBL economy · {day(today)}</p>
        <p className="text-xs text-amber-300">{PLAN_LABELS.pace[plan.pace]} · {PLAN_LABELS.building[plan.building]} · {PLAN_LABELS.companies[plan.companies]}</p>
      </div>
      <dl className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 text-center">
        <div className="p-3"><dt className="text-xs font-bold uppercase tracking-widest text-slate-500">Interest rate</dt><dd className="text-2xl font-extrabold">{economy.rate.toFixed(2)}%</dd></div>
        <div className="p-3"><dt className="text-xs font-bold uppercase tracking-widest text-slate-500">National index</dt><dd className="text-2xl font-extrabold">{economy.nation.toFixed(1)}</dd></div>
      </dl>
      <div className="grid gap-4 p-4 lg:grid-cols-3">
        {([["Rising this week", movers.slice(0, 5)], ["Falling this week", movers.slice(-5).reverse()]] as const).map(([title, list]) => (
          <div key={title}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">{title}</h3>
            <ul className="mt-1 text-sm">
              {list.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onOpen(m.id)} className="grid w-full grid-cols-[1fr_4.5rem_4.5rem] items-center gap-2 py-1 text-left hover:bg-slate-50">
                    <span className="truncate font-bold">{brands[m.id].name}</span>
                    <span className="text-right font-mono">${m.price.toFixed(2)}</span>
                    <span className="text-right"><Change value={m.move} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">Latest events</h3>
          <ul className="mt-1 text-sm">
            {recent.map((e) => (
              <li key={e.id} className="border-b border-slate-100 py-1 last:border-0">
                <span className="text-xs text-slate-500">{day(e.date)}</span>
                <span className="block font-semibold">{e.headline}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <details className="border-t border-slate-100 p-4">
        <summary className="cursor-pointer text-sm font-bold text-slate-700">How the cities are doing (100 = normal)</summary>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {cities.map(([team, index]) => (
            <li key={team} className="flex justify-between gap-2 border-b border-slate-100 py-1">
              <span>{cityOf(team)}</span>
              <span className={`font-mono font-bold ${index > 100.5 ? "text-emerald-700" : index < 99.5 ? "text-red-700" : "text-slate-600"}`}>{index.toFixed(1)}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

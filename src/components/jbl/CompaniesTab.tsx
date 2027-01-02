import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { JBL_SEASONS } from "../../api/jbl"
import { brands } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import type { ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"
import { COMPANY_IDS, companyResults, partnershipOf, type CompanyId, type FiscalYear } from "./companies"
import { companyCatalog } from "./companyCatalog"
import { SponsorLogo } from "./SponsorLogo"
import { Link } from "react-router-dom"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { isGameTimeRevealed } from "./gameReveal"
import { prizeMoney, useHeroAwards } from "./heroAward"
import { loadMarket, type Market } from "./marketData"
import { moveOver } from "./market"
import { Change, EconomyBoard, PriceChart } from "./MarketViews"

const money = (usd: number) => {
  const sign = usd < 0 ? "−" : ""
  const v = Math.abs(usd)
  return v >= 1e9 ? `${sign}$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${sign}$${(v / 1e6).toFixed(1)}M`
    : `${sign}$${Math.round(v / 1000)}K`
}
const change = (now: number, before: number) => {
  const pct = (now / before - 1) * 100
  return `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`
}
/** A season's books close once every club has played its home games. */
const isFinished = (clubs: ClubBusiness[]) => clubs.length > 0 && clubs.every((c) => c.homeGames.length >= 81)

type Books = { now: ClubBusiness[]; finished: Map<number, ClubBusiness[]>; lastYear: number }

async function loadBooks(season: number): Promise<Books> {
  const years = JBL_SEASONS.filter((y) => y <= season)
  const all = await Promise.all(years.map(async (y) => [y, await loadBusiness(y)] as const))
  const finished = new Map(all.filter(([, clubs]) => isFinished(clubs)))
  return { now: all.find(([y]) => y === season)?.[1] ?? [], finished, lastYear: finished.has(season) ? season : season - 1 }
}

export default function CompaniesTab({ season }: { season: number }) {
  const [books, setBooks] = useState<Books | null>(null)
  const [failed, setFailed] = useState(false)
  const [market, setMarket] = useState<Market | null>(null)
  const [params, setParams] = useSearchParams()
  const picked = COMPANY_IDS.find((id) => id === params.get("company"))

  useEffect(() => {
    loadBooks(season).then(setBooks).catch(() => setFailed(true))
  }, [season])

  useEffect(() => {
    loadMarket().then(setMarket).catch(() => {})
  }, [])

  const open = (id?: CompanyId) => setParams((current) => {
    const next = new URLSearchParams(current)
    if (id) next.set("company", id)
    else next.delete("company")
    return next
  })

  if (failed) return <p className="p-4 text-sm text-gray-500">The company figures could not be loaded.</p>
  if (!books) return <p className="p-4 text-sm text-gray-500">Loading...</p>
  if (picked) return <CompanySite id={picked} books={books} season={season} market={market} onBack={() => open()} />

  const rows = COMPANY_IDS.map((id) => ({
    id, latest: companyResults(id, books.lastYear, books.finished).at(-1)!, club: partnershipOf(id, books.now, season),
  })).sort((a, b) => b.latest.sales - a.latest.sales)

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">Every business behind the boards, by {books.lastYear} sales. Open one to visit its site.</p>
      {market && <EconomyBoard market={market} onOpen={open} />}
      {rows.some((r) => r.club?.newInPlaceOf || r.club?.newBoard) && (
        <section className="mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <h2 className="jbl-section">New in {season}</h2>
          <ul className="mt-2 text-sm">
            {rows.filter((r) => r.club?.newInPlaceOf || r.club?.newBoard).map(({ id, club }) => (
              <li key={id} className="py-1">
                <button type="button" onClick={() => open(id)} className="font-bold hover:underline">{brands[id].name}</button>
                {" "}{club!.newBoard ? "gets a new board" : `takes over ${club!.newInPlaceOf}’s board`} at {club!.venue}.
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ id, latest, club }) => (
          <li key={id}>
            <button type="button" onClick={() => open(id)} className="h-full w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <span className="flex justify-center py-6" style={{ background: brands[id].panel }}>
                <span className="rounded shadow-lg ring-2 ring-white/40"><SponsorLogo id={id} scale={2.5} /></span>
              </span>
              <span className="block p-4">
              <span className="mt-2 block text-xs font-bold text-slate-500">{companyCatalog[id].industry}</span>
              <span className="mt-1 block font-mono text-sm">
                {money(latest.sales)} sales · <span className={latest.netProfit < 0 ? "text-red-700" : "text-green-800"}>{money(latest.netProfit)} net</span>
              </span>
              {market && (
                <span className="block text-sm">
                  <span className="font-mono font-bold">${market.quotes.get(id)!.at(-1)!.price.toFixed(2)}</span>{" "}
                  <Change value={moveOver(market.quotes.get(id)!, 1)} />
                </span>
              )}
              <span className="block text-xs text-slate-500">{club ? `Board at ${club.venue} in ${season}` : `No JBL board in ${season}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CompanySite({ id, books, season, market, onBack }: { id: CompanyId; books: Books; season: number; market: Market | null; onBack: () => void }) {
  const brand = brands[id]
  const entry = companyCatalog[id]
  const profile = sponsorProfiles[id]
  const years = companyResults(id, books.lastYear, books.finished)
  const latest = years.at(-1)!
  const before = years.at(-2)!
  const club = partnershipOf(id, books.now)
  const troubles = books.now.flatMap((c) => c.incidents).filter((t) => t.company === id)
  const top = [...latest.lines].sort((a, b) => b.profit - a.profit)[0]
  const grown = latest.lines.map((l, i) => ({ name: l.name, by: l.sales / before.lines[i].sales }))
    .sort((a, b) => b.by - a.by)[0]
  const peak = Math.max(...years.map((y) => y.sales))

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-bold text-slate-600 hover:underline">← All companies</button>
      <article className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <div className="px-5 py-8" style={{ background: brand.panel, color: brand.ink }}>
          <SponsorLogo id={id} scale={4} />
          <p className="mt-4 max-w-xl text-lg font-bold">{entry.about}</p>
          <p className="mt-2 text-sm opacity-80">{entry.industry} · {profile.headquarters} · {profile.employees.toLocaleString("en-US")} employees</p>
        </div>

        {market && (
          <section className="border-b border-gray-100 p-5">
            <h2 className="jbl-section">Share price</h2>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
              <span className="font-mono text-3xl font-extrabold">${market.quotes.get(id)!.at(-1)!.price.toFixed(2)}</span>
              {([["Day", 1], ["Week", 5], ["Month", 21]] as const).map(([label, days]) => (
                <span key={label}>{label} <Change value={moveOver(market.quotes.get(id)!, days)} /></span>
              ))}
            </p>
            <PriceChart quotes={market.quotes.get(id)!} />
            {market.economy.events.filter((e) => e.company === id).slice(-3).reverse().map((e) => (
              <p key={e.id} className="mt-2 text-sm"><span className="text-xs text-slate-500">{e.date}</span> <b>{e.headline}.</b> {e.body}</p>
            ))}
          </section>
        )}

        <section className="p-5">
          <h2 className="jbl-section">What we do</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {latest.lines.map((l) => (
              <div key={l.name} className="rounded-lg border-t-4 bg-slate-50 p-3" style={{ borderColor: brand.panel }}>
                <h3 className="font-bold">{l.name}</h3>
                <p className="text-sm text-slate-600">{Math.round(l.sales / latest.sales * 100)}% of sales</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-gray-100 p-5">
          <h2 className="jbl-section">{latest.year} results</h2>
          <p className="mt-1 text-sm text-slate-600">
            Sales were {money(latest.sales)} ({change(latest.sales, before.sales)}) and net {latest.netProfit < 0 ? "loss" : "profit"} was {money(Math.abs(latest.netProfit))}.
            {" "}{top.profit > 0 ? `${top.name} earned the most, ${money(top.profit)}.` : "No line made money."}
            {" "}{grown.by > 1 ? `${grown.name} grew fastest (${change(grown.by, 1)}).` : "Sales fell in every line."}
          </p>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-slate-500">
                <th className="py-1 text-left">Line of business</th><th className="text-right">Sales</th>
                <th className="text-right">Profit</th><th className="text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {latest.lines.map((l) => (
                <tr key={l.name} className="border-b border-gray-50">
                  <td className="py-1.5">{l.name}</td>
                  <td className="text-right font-mono">{money(l.sales)}</td>
                  <td className={`text-right font-mono ${l.profit < 0 ? "text-red-700" : ""}`}>{money(l.profit)}</td>
                  <td className="text-right font-mono text-slate-500">{Math.round(l.profit / l.sales * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          {latest.partnership && (
            <p className="mt-2 text-xs text-slate-500">
              The board at {latest.partnership.venue} cost {money(latest.partnership.annualUsd)}, taken from operating profit of {money(latest.operatingProfit)},
              and {latest.ballparkSales >= 0 ? "added" : "did not pay off: sales were down"} {money(Math.abs(latest.ballparkSales))}{latest.ballparkSales >= 0 ? " in sales" : ""}.
            </p>
          )}
          <History years={years} peak={peak} color={brand.panel} />
        </section>

        <section className="border-t border-gray-100 p-5">
          <h2 className="jbl-section">At the ballpark</h2>
          <p className="mt-1 text-sm">
            {club?.endedOn ? `Our partnership with the ${club.team} ended on ${club.endedOn}.`
              : club ? `Proud partner of the ${club.team}. Find our board at ${club.venue} in ${season}.` : `We have no JBL board in ${season}.`}
          </p>
          <Awards id={id} season={season} />
          {troubles.map((t) => (
            <div key={t.id} className="mt-3 border-l-4 border-red-700 bg-red-50 p-3 text-sm">
              <p className="text-xs text-slate-500">{t.date}</p>
              <h3 className="font-bold">{t.headline}</h3>
              <p>{t.body}</p>
            </div>
          ))}
        </section>
      </article>
    </div>
  )
}

function Awards({ id, season }: { id: CompanyId; season: number }) {
  const keepSeason = useKeepJblSeason()
  const given = useHeroAwards(season).filter((a) => a.sponsor === id && isGameTimeRevealed(a.date))
  if (!given.length) return null
  return (
    <div className="mt-3">
      <h3 className="font-bold">Player of the Game awards, {season}</h3>
      <p className="text-sm text-slate-600">{given.length} presented, {prizeMoney(given.reduce((sum, a) => sum + a.prizeUsd, 0))} in prizes.</p>
      <ul className="mt-1 text-sm">
        {given.slice(-5).reverse().map((a) => (
          <li key={a.gameId} className="flex justify-between gap-3 border-b border-gray-50 py-1">
            <Link to={keepSeason(`/jbl/games/${a.gameId}?result=1`)} className="hover:underline">
              <span className="font-mono text-xs text-slate-500">{a.date}</span> <b>{a.player}</b> <span className="text-slate-600">{a.team} · {a.line}</span>
            </Link>
            <span className="font-mono">{prizeMoney(a.prizeUsd)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function History({ years, peak, color }: { years: FiscalYear[]; peak: number; color: string }) {
  return (
    <>
      <h3 className="mt-5 font-bold">Five-year record</h3>
      <ul className="mt-1 text-sm">
        {years.slice(-5).map((y) => (
          <li key={y.year} className="grid grid-cols-[3rem_1fr_5rem_5rem] items-center gap-3 py-1">
            <span className="font-mono text-slate-500">{y.year}</span>
            <span className="h-3 rounded bg-slate-100">
              <span className="block h-3 rounded ring-1 ring-black/20" style={{ width: `${y.sales / peak * 100}%`, background: color }} />
            </span>
            <span className="text-right font-mono">{money(y.sales)}</span>
            <span className={`text-right font-mono ${y.netProfit < 0 ? "text-red-700" : "text-green-800"}`}>{money(y.netProfit)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-slate-500">Bars show sales; the last column is net profit.</p>
    </>
  )
}

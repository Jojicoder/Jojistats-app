import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { JBL_SEASONS } from "../../api/jbl"
import { brands } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import type { ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"
import { COMPANY_IDS, companyResults, partnershipOf, type CompanyId, type FiscalYear } from "./companies"
import { companyStories } from "./companyStories"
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
              <span className="mt-2 block text-xs font-bold text-slate-500">{companyCatalog[id].industry} · Est. {companyStories[id].founded}</span>
              <span className="block text-sm font-bold text-slate-800">{companyStories[id].signature}</span>
              <span className="mt-1 block font-mono text-sm">
                {money(latest.sales)} sales · <span className={latest.netProfit < 0 ? "text-red-700" : "text-emerald-800"}>{money(latest.netProfit)} net</span>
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

/** The company's mark, on its own. */
function Mark({ id, className, color }: { id: CompanyId; className: string; color: string }) {
  return (
    <svg viewBox="-0.5 -0.5 13 13" aria-hidden="true" className={className} fill={color} stroke={color} strokeWidth="0.35">
      <path d={brands[id].mark} />
    </svg>
  )
}

const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5"

function CompanySite({ id, books, season, market, onBack }: { id: CompanyId; books: Books; season: number; market: Market | null; onBack: () => void }) {
  const brand = brands[id]
  const entry = companyCatalog[id]
  const profile = sponsorProfiles[id]
  const story = companyStories[id]
  const years = companyResults(id, books.lastYear, books.finished)
  const latest = years.at(-1)!
  const before = years.at(-2)!
  const club = partnershipOf(id, books.now)
  const troubles = books.now.flatMap((c) => c.incidents).filter((t) => t.company === id)
  const top = [...latest.lines].sort((a, b) => b.profit - a.profit)[0]
  const grown = latest.lines.map((l, i) => ({ name: l.name, by: l.sales / before.lines[i].sales }))
    .sort((a, b) => b.by - a.by)[0]
  const quotes = market?.quotes.get(id)
  const figures: [string, string, React.ReactNode][] = [
    [`${latest.year} sales`, money(latest.sales), `${change(latest.sales, before.sales)} on ${before.year}`],
    [latest.netProfit < 0 ? "Net loss" : "Net profit", money(Math.abs(latest.netProfit)),
      `${Math.round(latest.netProfit / latest.sales * 100)}% of sales`],
    ["People", profile.employees.toLocaleString("en-US"), profile.headquarters],
    ...(quotes ? [["Share price", `$${quotes.at(-1)!.price.toFixed(2)}`,
      <>This month <Change value={moveOver(quotes, 21)} /></>] as [string, string, React.ReactNode]] : []),
  ]

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-bold text-slate-600 hover:underline">← All companies</button>

      <div className="relative overflow-hidden rounded-2xl px-6 py-10 shadow-sm sm:px-10 sm:py-14" style={{ background: brand.panel, color: brand.ink }}>
        <Mark id={id} color={brand.ink} className="pointer-events-none absolute -bottom-16 -right-10 h-80 w-80 -rotate-12 opacity-10 sm:h-[26rem] sm:w-[26rem]" />
        <div className="relative">
          <SponsorLogo id={id} scale={3} />
          <p className="mt-6 max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">{entry.about}</p>
          <p className="mt-4 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wide">
            {[entry.industry, profile.headquarters, ...(club && !club.endedOn ? [`Partner of the ${club.team}`] : [])].map((tag) => (
              <span key={tag} className="rounded-full border px-3 py-1" style={{ borderColor: brand.ink }}>{tag}</span>
            ))}
          </p>
        </div>
      </div>

      <section className="grid overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 md:grid-cols-2">
        <div className="p-5 sm:p-6">
          <h2 className="jbl-section">Our story · Est. {story.founded}</h2>
          <p className="mt-2 leading-relaxed text-slate-700">{story.origin}</p>
        </div>
        <div className="border-t border-slate-200 bg-slate-50 p-5 sm:p-6 md:border-l md:border-t-0">
          <h2 className="jbl-section">Our signature</h2>
          <p className="mt-2 text-xl font-extrabold text-slate-900">{story.signature}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700"><b>Our pitch for baseball fans</b> · {story.proposal}</p>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {figures.map(([label, value, note]) => (
          <div key={label} className="rounded-2xl border-t-4 bg-white p-4 shadow-sm ring-1 ring-black/5" style={{ borderTopColor: brand.panel }}>
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 font-mono text-2xl font-extrabold sm:text-3xl">{value}</dd>
            <dd className="text-xs text-slate-500">{note}</dd>
          </div>
        ))}
      </dl>

      <section className={card}>
        <h2 className="jbl-section">What we do</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {latest.lines.map((l) => {
            const share = Math.round(l.sales / latest.sales * 100)
            return (
              <div key={l.name} className="relative overflow-hidden rounded-xl p-5" style={{ background: brand.panel, color: brand.ink }}>
                <Mark id={id} color={brand.ink} className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 opacity-15" />
                <p className="text-5xl font-extrabold">{share}<span className="text-2xl">%</span></p>
                <h3 className="mt-2 text-lg font-bold leading-tight">{l.name}</h3>
                <p className="text-sm opacity-80">of sales · {Math.round(l.profit / l.sales * 100)}% margin</p>
                <span className="mt-3 block h-1.5 rounded-full border" style={{ borderColor: brand.ink }}>
                  <span className="block h-full rounded-full" style={{ width: `${share}%`, background: brand.ink }} />
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        {club && !club.endedOn && (
          // The board as it hangs on the outfield wall
          <div aria-hidden="true">
            <div className="flex justify-center bg-gradient-to-b from-sky-200 to-sky-100 pt-8">
              <div className="flex w-full justify-center border-t-8 border-[#e9c63f] bg-[#173d2c] py-5">
                <span className="rounded shadow-lg"><SponsorLogo id={id} scale={3.5} /></span>
              </div>
            </div>
            <div className="h-3 bg-[#b9804f]" />
            <div className="h-8 bg-[repeating-linear-gradient(90deg,#3d8b4e_0_40px,#46995a_40px_80px)]" />
          </div>
        )}
        <div className="p-5">
          <h2 className="jbl-section">At the ballpark</h2>
          <p className="mt-1 text-sm">
            {club?.endedOn ? `Our partnership with the ${club.team} ended on ${club.endedOn}.`
              : club ? `Proud partner of the ${club.team}. Find our board at ${club.venue} in ${season}.` : `We have no JBL board in ${season}.`}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Annual sponsorship budget across all partners <b>{profile.annualSponsorshipBudgetUsd.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}</b>
          </p>
          <Awards id={id} season={season} />
          {troubles.map((t) => (
            <div key={t.id} className="mt-3 border-l-4 border-red-700 bg-red-50 p-3 text-sm">
              <p className="text-xs text-slate-500">{t.date}</p>
              <h3 className="font-bold">{t.headline}</h3>
              <p>{t.body}</p>
            </div>
          ))}
        </div>
      </section>

      {quotes && market && (
        <section className={card}>
          <h2 className="jbl-section">Share price</h2>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="font-mono text-3xl font-extrabold">${quotes.at(-1)!.price.toFixed(2)}</span>
            {([["Day", 1], ["Week", 5], ["Month", 21]] as const).map(([label, days]) => (
              <span key={label}>{label} <Change value={moveOver(quotes, days)} /></span>
            ))}
          </p>
          <PriceChart quotes={quotes} />
          {market.economy.events.filter((e) => e.company === id).slice(-3).reverse().map((e) => (
            <p key={e.id} className="mt-2 text-sm"><span className="text-xs text-slate-500">{e.date}</span> <b>{e.headline}.</b> {e.body}</p>
          ))}
        </section>
      )}

      <section className={card}>
        <h2 className="jbl-section">{latest.year} results</h2>
        <p className="mt-1 text-sm text-slate-600">
          Sales were {money(latest.sales)} ({change(latest.sales, before.sales)}) and net {latest.netProfit < 0 ? "loss" : "profit"} was {money(Math.abs(latest.netProfit))}.
          {" "}{top.profit > 0 ? `${top.name} earned the most, ${money(top.profit)}.` : "No line made money."}
          {" "}{grown.by > 1 ? `${grown.name} grew fastest (${change(grown.by, 1)}).` : "Sales fell in every line."}
        </p>
        <div className="mt-3 grid gap-6 lg:grid-cols-2">
          <div>
            <table className="w-full text-sm">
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
          </div>
          <History years={years} color={brand.panel} />
        </div>
      </section>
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

function History({ years, color }: { years: FiscalYear[]; color: string }) {
  const shown = years.slice(-5)
  const peak = Math.max(...shown.map((y) => y.sales))
  return (
    <div>
      <h3 className="font-bold">Five-year record</h3>
      <ul className="mt-2 grid grid-cols-5 items-end gap-2 text-center">
        {shown.map((y) => (
          <li key={y.year}>
            <span className="block font-mono text-xs">{money(y.sales)}</span>
            <span className="mt-1 flex h-36 items-end">
              <span className="block w-full rounded-t ring-1 ring-black/20" style={{ height: `${y.sales / peak * 100}%`, background: color }} />
            </span>
            <span className="mt-1 block font-mono text-xs text-slate-500">{y.year}</span>
            <span className={`block font-mono text-xs ${y.netProfit < 0 ? "text-red-700" : "text-emerald-800"}`}>{money(y.netProfit)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-slate-500">Bars show sales; the figure under each year is net profit.</p>
    </div>
  )
}

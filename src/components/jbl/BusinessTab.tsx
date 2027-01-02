import { useEffect, useState } from "react"
import type { ClubBusiness, Contract } from "./business"
import { loadBusiness } from "./businessData"
import { getJblBudgets } from "../../api/jbl"
import { SponsorLink } from "./SponsorLogo"
import { teamBadge, teamLogoUrl } from "./teamTheme"
import { clubTones } from "./clubStyle"

const money = (usd: number) => {
  const sign = usd < 0 ? "−" : ""
  const v = Math.abs(usd)
  return v >= 1e6 ? `${sign}$${(v / 1e6).toFixed(1)}M` : `${sign}$${Math.round(v / 1000)}K`
}
const count = (n: number) => n.toLocaleString("en-US")

export default function BusinessTab({ season, selectedTeamName }: { season: number; selectedTeamName?: string }) {
  const [clubs, setClubs] = useState<ClubBusiness[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [picked, setPicked] = useState<string>()

  useEffect(() => {
    loadBusiness(season).then(setClubs).catch(() => setFailed(true))
  }, [season])

  if (failed) return <p className="p-4 text-sm text-gray-500">The business figures could not be loaded.</p>
  if (!clubs) return <p className="p-4 text-sm text-gray-500">Loading...</p>

  const ranked = [...clubs].sort((a, b) => b.average - a.average)
  const club = clubs.find((c) => c.team === (picked ?? selectedTeamName)) ?? ranked[0]
  if (!club) return null
  if (clubs.every((c) => !c.homeGames.length)) return <Preseason clubs={clubs} season={season} club={club} onPick={setPicked} />

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        {([["Biggest crowds", (c: ClubBusiness) => c.average, (c: ClubBusiness) => count(c.average), "fans a game"],
          ["Most revenue", (c: ClubBusiness) => c.revenue, (c: ClubBusiness) => money(c.revenue), "this season"],
          ["Most profit", (c: ClubBusiness) => c.profit, (c: ClubBusiness) => money(c.profit), "this season"]] as const).map(([title, value, show, note]) => {
          const best = [...clubs].sort((a, b) => value(b) - value(a))[0]
          const tones = clubTones(best.team)
          return (
            <button key={title} type="button" onClick={() => setPicked(best.team)} className="relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-md" style={tones.band}>
              <img src={teamLogoUrl(best.team)} alt="" className="pointer-events-none absolute -right-5 -top-6 h-40 w-40 object-contain opacity-25" />
              <span className="block text-xs font-bold uppercase tracking-[0.25em] opacity-75">{title}</span>
              <span className="display-type relative mt-1 block text-5xl leading-none" style={{ color: tones.glow }}>{show(best)}</span>
              <span className="relative block text-sm font-semibold">{best.team} <span className="opacity-70">· {note}</span></span>
            </button>
          )
        })}
      </div>
      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <div className="px-4 py-3">
          <h2 className="jbl-section">Gate and money</h2>
          <p className="mt-1 text-sm text-slate-600">Season to date, in order of average crowd. Pick a club for its books and sponsors.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs font-bold text-gray-400">
                {["Club", "W–L", "Avg crowd", "Filled", "Sellouts", "Avg ticket", "Revenue", "Profit"].map((label, i) => (
                  <th key={label} className={`px-3 pb-2 ${i ? "text-right" : "text-left"}`}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ranked.map((c) => (
                <tr key={c.team} className={`border-b border-gray-50 last:border-0 ${c.team === club.team ? "bg-green-50" : ""}`}>
                  <td className="px-3 py-2" style={{ boxShadow: `inset 5px 0 0 ${clubTones(c.team).dark}` }}>
                    <button type="button" className="flex items-center gap-2 text-left font-bold hover:underline" onClick={() => setPicked(c.team)} aria-pressed={c.team === club.team}>
                      {teamBadge(c.team, "md")}{c.team}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 text-right font-mono text-gray-500">{c.wins}–{c.losses}</td>
                  <td className="px-3 text-right font-mono font-semibold">{count(c.average)}</td>
                  <td className="px-3 text-right font-mono text-gray-500">
                    {Math.round(c.fill * 100)}%
                    <span className="ml-auto mt-1 block h-1.5 w-20 rounded bg-slate-100">
                      <span className="block h-1.5 rounded" style={{ width: `${c.fill * 100}%`, background: clubTones(c.team).dark }} />
                    </span>
                  </td>
                  <td className="px-3 text-right font-mono text-gray-500">{c.sellouts}</td>
                  <td className="px-3 text-right font-mono text-gray-500">${c.averageTicket.toFixed(0)}</td>
                  <td className="px-3 text-right font-mono text-gray-500">{money(c.revenue)}</td>
                  <td className={`px-3 text-right font-mono font-semibold ${c.profit < 0 ? "text-red-700" : "text-emerald-800"}`}>{money(c.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <div className="-m-4 mb-4 flex items-center gap-3 rounded-t-2xl p-4 text-white" style={clubTones(club.team).band}>
            <img src={teamLogoUrl(club.team)} alt="" className="h-16 w-16 object-contain drop-shadow-lg" />
            <div>
              <h2 className="display-type text-3xl leading-none text-white">{club.team}</h2>
              <p className="text-sm opacity-80">{club.venue} · {count(club.capacity)} seats · {count(club.attendance)} fans so far</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Ledger title="Income" total={club.revenue} rows={[
              ["Tickets", club.income.tickets], ["Food and merchandise", club.income.concessions],
              ["Sponsors", club.income.sponsors], ["League share", club.income.league],
            ]} />
            <Ledger title="Costs" total={club.expenses} rows={[
              ["Player payroll", club.costs.payroll], ["Running game days", club.costs.gamedays],
              ["Front office", club.costs.frontOffice],
            ]} />
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <h2 className="jbl-section">Sponsors</h2>
          <SponsorList contracts={club.contracts} season={season} />
        </section>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <h2 className="jbl-section">Home crowds</h2>
        {club.homeGames.length ? (
          <ul className="mt-2 max-h-96 divide-y divide-gray-100 overflow-y-auto text-sm">
            {[...club.homeGames].reverse().map((g) => (
              <li key={g.gameId} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 py-1.5">
                <span className="font-mono text-xs text-slate-500">{g.date}</span>
                <span className="min-w-0">
                  <span className="block truncate">vs {g.away}{g.event && <span className="ml-2 text-xs font-bold text-amber-700">{g.event}</span>}</span>
                  <span className="mt-0.5 block h-1.5 rounded bg-slate-100">
                    <span className="block h-1.5 rounded bg-green-800" style={{ width: `${(g.attendance / club.capacity) * 100}%` }} />
                  </span>
                </span>
                <span className="text-right font-mono">
                  {count(g.attendance)}{g.soldOut && <span className="ml-1 text-xs font-bold text-red-700">SOLD OUT</span>}
                  <span className="block text-xs text-slate-500">${g.ticketUsd} a seat</span>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-gray-500">No home games have been played yet.</p>}
      </section>
    </div>
  )
}

function SponsorList({ contracts, season }: { contracts: Contract[]; season: number }) {
  return (
    <ul className="mt-2 divide-y divide-gray-100">
      {contracts.map((c) => (
        <li key={c.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
          <span>
            <SponsorLink id={c.id} />
            <span className="block text-xs text-slate-500">{c.headquarters} · {c.from === c.through ? c.from : `${c.from}–${c.through}`}</span>
          </span>
          <span className="text-right">
            <span className="font-mono font-semibold">{money(c.annualUsd)}</span>
            <span className="text-xs text-slate-500"> a year</span>
            {c.review && Math.abs(c.review.change) >= 0.005 && (
              <span className={`block text-xs ${c.review.change > 0 ? "text-emerald-800" : "text-red-700"}`}>
                {c.review.change > 0 ? "▲" : "▼"} {Math.abs(c.review.change * 100).toFixed(0)}% this year, {c.review.reason}
              </span>
            )}
            <Outcome contract={c} season={season} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Before Opening Day there are no crowds yet, only what the sponsors have signed for. */
function Preseason({ clubs, season, club, onPick }: { clubs: ClubBusiness[]; season: number; club: ClubBusiness; onPick: (team: string) => void }) {
  const totals = clubs.map((c) => {
    const now = c.contracts.reduce((sum, d) => sum + d.annualUsd, 0)
    // What the same deals were worth before this New Year's review
    const before = c.contracts.reduce((sum, d) => sum + d.annualUsd / (1 + (d.review?.change ?? 0)), 0)
    return { team: c.team, now, change: before ? now / before - 1 : 0 }
  }).sort((a, b) => b.now - a.now)
  const [budgets, setBudgets] = useState<Map<string, number>>(new Map())
  useEffect(() => {
    getJblBudgets(season).then(setBudgets).catch(() => {})
  }, [season])
  const level = budgets.get(club.team)

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <h2 className="jbl-section">{season} sponsor money</h2>
        <p className="mt-1 text-sm text-slate-600">Signed fees by club. Crowds and accounts start on Opening Day.</p>
        <ul className="mt-2 text-sm">
          {totals.map((t) => (
            <li key={t.team}>
              <button type="button" onClick={() => onPick(t.team)} aria-pressed={t.team === club.team}
                className={`grid w-full grid-cols-[1fr_5rem_4rem] items-center gap-2 border-b border-gray-50 py-1.5 pl-2 text-left ${t.team === club.team ? "bg-green-50" : ""}`}
                style={{ boxShadow: `inset 5px 0 0 ${clubTones(t.team).dark}` }}>
                <span className="flex items-center gap-2 font-bold">{teamBadge(t.team, "md")}{t.team}</span>
                <span className="text-right font-mono">{money(t.now)}</span>
                <span className={`text-right font-mono text-xs ${t.change >= 0 ? "text-emerald-800" : "text-red-700"}`}>{t.change >= 0 ? "+" : "−"}{Math.abs(t.change * 100).toFixed(1)}%</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div className="-m-4 mb-2 flex items-center gap-3 rounded-t-2xl p-4 text-white" style={clubTones(club.team).band}>
          <img src={teamLogoUrl(club.team)} alt="" className="h-16 w-16 object-contain drop-shadow-lg" />
          <div>
            <h2 className="display-type text-3xl leading-none text-white">{club.team}</h2>
            <p className="text-sm opacity-80">{club.venue} · sponsors for {season}</p>
          </div>
        </div>
        {level !== undefined && (
          <p className="mb-2 mt-4 rounded-xl bg-[#f7f8f3] p-3 text-sm">
            <b>Spending power: {level > 0 ? "High" : level < 0 ? "Low" : "Middle"}.</b>{" "}
            {level > 0 ? "First pick of free agents in season, quicker to replace a struggling player, and room for one more trade."
              : level < 0 ? "Picks after the others, gives struggling players longer and can make fewer trades."
              : "The usual room for in-season moves."}
          </p>
        )}
        <SponsorList contracts={club.contracts} season={season} />
      </section>
    </div>
  )
}

function Ledger({ title, total, rows }: { title: string; total: number; rows: [string, number][] }) {
  return (
    <div>
      <h3 className="border-b-2 border-slate-800 pb-1 font-bold">{title}</h3>
      <dl className="text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between border-b border-gray-100 py-1">
            <dt className="text-slate-600">{label}</dt><dd className="font-mono">{money(value)}</dd>
          </div>
        ))}
        <div className="flex justify-between py-1 font-bold"><dt>Total</dt><dd className="font-mono">{money(total)}</dd></div>
      </dl>
    </div>
  )
}

function Outcome({ contract, season }: { contract: Contract; season: number }) {
  const { outcome, through, endedOn } = contract
  if (contract.joinedOn && !outcome) return <span className="block text-xs font-bold text-sky-700">Joined {contract.joinedOn}</span>
  if (endedOn) return <span className="block text-xs font-bold text-red-700">Cancelled {endedOn}</span>
  if (!outcome) return through === season ? <span className="block text-xs font-bold text-amber-700">Expires after this season</span> : null
  const text = outcome.kind === "raise" ? `Renewing at ${money(outcome.annualUsd)}`
    : outcome.kind === "renew" ? "Renewing on the same terms" : "Not renewing"
  return <span className={`block text-xs font-bold ${outcome.kind === "end" ? "text-red-700" : "text-emerald-800"}`}>{text}</span>
}

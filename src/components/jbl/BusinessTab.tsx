import { useEffect, useState } from "react"
import { getJblSchedule, JBL_SEASONS, jblTeamDivision } from "../../api/jbl"
import { leagueBusiness, type BusinessGame, type ClubBusiness, type Contract } from "./business"
import { filterRevealedGames } from "./gameReveal"
import { teamBadge } from "./teamTheme"

const money = (usd: number) => {
  const sign = usd < 0 ? "−" : ""
  const v = Math.abs(usd)
  return v >= 1e6 ? `${sign}$${(v / 1e6).toFixed(1)}M` : `${sign}$${Math.round(v / 1000)}K`
}
const count = (n: number) => n.toLocaleString("en-US")

/** The schedule with scores only on the games whose results are out. */
async function revealedSchedule(season: number): Promise<BusinessGame[]> {
  const schedule = await getJblSchedule(season)
  const shown = new Set(filterRevealedGames(schedule.filter((g) => g.finalScore)).map((g) => g.gameId))
  return schedule.map((g) => ({ ...g, finalScore: shown.has(g.gameId) ? g.finalScore : null }))
}

async function loadBusiness(season: number) {
  const [games, before] = await Promise.all([
    revealedSchedule(season),
    JBL_SEASONS.includes(season - 1) ? revealedSchedule(season - 1) : Promise.resolve([]),
  ])
  const lastPct = new Map<string, number>()
  for (const club of leagueBusiness(season - 1, before, jblTeamDivision)) {
    if (club.wins + club.losses) lastPct.set(club.team, club.wins / (club.wins + club.losses))
  }
  return leagueBusiness(season, games, jblTeamDivision, lastPct)
}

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

  return (
    <div className="mx-auto max-w-7xl space-y-5">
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
                  <td className="px-3 py-2">
                    <button type="button" className="flex items-center gap-2 text-left font-bold hover:underline" onClick={() => setPicked(c.team)} aria-pressed={c.team === club.team}>
                      {teamBadge(c.team, "md")}{c.team}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 text-right font-mono text-gray-500">{c.wins}–{c.losses}</td>
                  <td className="px-3 text-right font-mono font-semibold">{count(c.average)}</td>
                  <td className="px-3 text-right font-mono text-gray-500">{Math.round(c.fill * 100)}%</td>
                  <td className="px-3 text-right font-mono text-gray-500">{c.sellouts}</td>
                  <td className="px-3 text-right font-mono text-gray-500">${c.averageTicket.toFixed(0)}</td>
                  <td className="px-3 text-right font-mono text-gray-500">{money(c.revenue)}</td>
                  <td className={`px-3 text-right font-mono font-semibold ${c.profit < 0 ? "text-red-700" : "text-green-800"}`}>{money(c.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
          <h2 className="jbl-section">{club.team}</h2>
          <p className="mb-3 text-sm text-slate-600">{club.venue} · {count(club.capacity)} seats · {count(club.attendance)} fans so far</p>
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
          <ul className="mt-2 divide-y divide-gray-100">
            {club.contracts.map((c) => (
              <li key={c.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-bold">{c.name}</span>
                  <span className="block text-xs text-slate-500">{c.headquarters} · {c.from === c.through ? c.from : `${c.from}–${c.through}`}</span>
                </span>
                <span className="text-right">
                  <span className="font-mono font-semibold">{money(c.annualUsd)}</span>
                  <span className="text-xs text-slate-500"> a year</span>
                  <Outcome contract={c} season={season} />
                </span>
              </li>
            ))}
          </ul>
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
  const { outcome, through } = contract
  if (!outcome) return through === season ? <span className="block text-xs font-bold text-amber-700">Expires after this season</span> : null
  const text = outcome.kind === "raise" ? `Renewing at ${money(outcome.annualUsd)}`
    : outcome.kind === "renew" ? "Renewing on the same terms" : "Not renewing"
  return <span className={`block text-xs font-bold ${outcome.kind === "end" ? "text-red-700" : "text-green-800"}`}>{text}</span>
}

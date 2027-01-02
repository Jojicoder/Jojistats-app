import { useEffect, useState } from "react"
import { getJblStats, JBL_SEASONS, type JblSeasonStats } from "../../api/jbl"
import { brands } from "../record/sponsorBoards"
import { ballparks } from "../record/ballparks"
import type { ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"
import { TEAM_FACTS } from "./teamFacts"

const money = (usd: number) => {
  const sign = usd < 0 ? "−" : ""
  const v = Math.abs(usd)
  return v >= 1e6 ? `${sign}$${(v / 1e6).toFixed(1)}M` : `${sign}$${Math.round(v / 1000)}K`
}
const count = (n: number) => n.toLocaleString("en-US")
const rankOf = (clubs: ClubBusiness[], club: ClubBusiness, value: (c: ClubBusiness) => number) =>
  1 + clubs.filter((c) => value(c) > value(club)).length

type Year = { season: number; clubs: ClubBusiness[] }

/** The park, the money and the season, under the club's philosophy. */
export default function TeamProfileDetails({ team, season }: { team: string; season: number }) {
  const [years, setYears] = useState<Year[]>([])
  const [stats, setStats] = useState<JblSeasonStats | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(JBL_SEASONS.filter((y) => y <= season).sort()
      .map(async (y) => ({ season: y, clubs: await loadBusiness(y) })))
      .then(async (all) => {
        // Before Opening Day the latest figures are last season's
        const played = all.filter((y) => y.clubs.some((c) => c.homeGames.length))
        const latest = played.at(-1)
        const totals = latest ? await getJblStats(latest.season).catch(() => null) : null
        if (cancelled) return
        setYears(played)
        setStats(totals)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [season])

  const facts = TEAM_FACTS[team]
  const latest = years.at(-1)
  const club = latest?.clubs.find((c) => c.team === team)
  const park = club && ballparks.get(club.venue)
  const batters = stats?.batters.filter((b) => b.team === team) ?? []
  const pitchers = stats?.pitchers.filter((p) => p.team === team) ?? []
  const top = <T,>(rows: T[], value: (row: T) => number) => [...rows].sort((a, b) => value(b) - value(a))[0]
  const leaders = [
    ["Home runs", top(batters, (b) => b.hr), (b: { hr?: number }) => String(b.hr)],
    ["Runs batted in", top(batters, (b) => b.rbi), (b: { rbi?: number }) => String(b.rbi)],
    ["Hits", top(batters, (b) => b.h), (b: { h?: number }) => String(b.h)],
    ["Wins", top(pitchers, (p) => p.w), (p: { w?: number }) => String(p.w)],
    ["Strikeouts", top(pitchers, (p) => p.so), (p: { so?: number }) => String(p.so)],
    ["Saves", top(pitchers, (p) => p.sv), (p: { sv?: number }) => String(p.sv)],
  ] as const

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {facts && (
        <Card title="About the club">
          <p className="text-sm leading-relaxed text-slate-600">{facts.story}</p>
          <Facts rows={[["Founded", String(facts.founded)], ["Home", facts.home], ["Mascot", facts.mascot], ["Rival", facts.rival]]} />
        </Card>
      )}
      {latest && club && park && (
        <Card title={club.venue}>
          <Facts rows={[
            ["Seats", count(club.capacity)],
            ["Down the lines", `${park.corner} ft`], ["Power alleys", `${park.gap} ft`],
            ["Center field", `${park.center} ft`], ["Wall height", `${park.height} ft`],
            [`Average crowd, ${latest.season}`, `${count(club.average)} (${Math.round(club.fill * 100)}% full)`],
            ["Average ticket", `$${club.averageTicket.toFixed(0)}`], ["Sellouts", String(club.sellouts)],
          ]} />
        </Card>
      )}
      {latest && club && (
        <Card title={`${latest.season} money`}>
          <div className="grid grid-cols-2 gap-3">
            <Figure label="Revenue" value={money(club.revenue)} note={`No. ${rankOf(latest.clubs, club, (c) => c.revenue)} of ${latest.clubs.length}`} />
            <Figure label={club.profit < 0 ? "Loss" : "Profit"} value={money(club.profit)} note={`No. ${rankOf(latest.clubs, club, (c) => c.profit)} of ${latest.clubs.length}`} />
          </div>
          <h3 className="mt-4 text-sm font-bold">Where it came from</h3>
          {([["Tickets", club.income.tickets], ["Food and merchandise", club.income.concessions],
            ["Sponsors", club.income.sponsors], ["League share", club.income.league]] as const).map(([label, value]) => (
            <div key={label} className="mt-1.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-600">{label}</span><span className="font-mono">{money(value)}</span></div>
              <div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-green-800" style={{ width: `${value / club.revenue * 100}%` }} /></div>
            </div>
          ))}
          <h3 className="mt-4 text-sm font-bold">Where it went</h3>
          <Facts rows={[["Player payroll", money(club.costs.payroll)], ["Running game days", money(club.costs.gamedays)],
            ["Front office", money(club.costs.frontOffice)]]} />
        </Card>
      )}
      {latest && club && (
        <Card title={`${latest.season} season`}>
          <p className="display-type text-3xl">{club.wins}–{club.losses}</p>
          {leaders.some(([, row]) => row) && (
            <>
              <h3 className="mt-3 text-sm font-bold">Club leaders</h3>
              <dl className="text-sm">
                {leaders.map(([label, row, value]) => row && (
                  <div key={label} className="flex justify-between gap-3 border-b border-gray-100 py-1">
                    <dt className="text-slate-600">{label}</dt>
                    <dd><span className="font-semibold">{row.name}</span> <span className="ml-2 font-mono">{value(row as never)}</span></dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <h3 className="mt-4 text-sm font-bold">Sponsors</h3>
          <p className="text-sm text-slate-600">{club.boards.flatMap((id) => id ? [brands[id as keyof typeof brands].name] : []).join(" · ")}</p>
        </Card>
      )}
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="mb-3 text-3xl leading-none text-slate-900">{title}</h2>
      {children}
    </section>
  )
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 border-b border-gray-100 py-1.5">
          <dt className="text-slate-600">{label}</dt><dd className="text-right font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-mono text-2xl font-bold">{value}</p>
      <p className="text-xs text-slate-500">{note}</p>
    </div>
  )
}

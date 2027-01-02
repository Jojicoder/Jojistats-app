// The sponsors' books. Like the clubs', they are worked out from the schedule and results:
// the same company and season always give the same figures.
import { brands } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import { chance, type ClubBusiness } from "./business"
import { companyCatalog } from "./companyCatalog"

export type CompanyId = keyof typeof brands

export const COMPANY_IDS = (Object.keys(brands) as CompanyId[])
  .sort((a, b) => brands[a].name.localeCompare(brands[b].name))

/** Where a company advertised in one season. */
export type Partnership = {
  team: string
  venue: string
  annualUsd: number
  fill: number
  attendance: number
  /** Set in the season a company takes over another's board. */
  newInPlaceOf?: string
  /** Set in the season a company gets a newly added board. */
  newBoard?: boolean
  /** The day the deal was broken off, if it was. */
  endedOn?: string
}

export type FiscalYear = {
  year: number
  lines: { name: string; sales: number; profit: number }[]
  /** Extra sales put down to the board in the park, already counted in the lines. */
  ballparkSales: number
  sales: number
  operatingProfit: number
  netProfit: number
  partnership?: Partnership
}

const FIRST_YEAR = 2022
const TAX = 0.25

const between = (key: string, low: number, high: number) => low + chance(key) * (high - low)

/**
 * How far a line of business has grown since 2026. Up to then it follows its own
 * pace; afterwards good and bad spells of three years take turns, so no company
 * rises or sinks for ever.
 */
function grownSince2026(id: CompanyId, name: string, year: number, pace: number) {
  if (year <= 2026) return (1 + pace) ** (year - 2026)
  const phase = Math.floor(chance(`${id}|phase`) * 3)
  let size = 1
  for (let y = 2027; y <= year; y++) {
    const spell = between(`${id}|spell|${Math.floor((y + phase) / 3)}`, -0.07, 0.07)
    size *= 1 + 0.025 + spell + between(`${id}|${name}|drift`, -0.015, 0.015)
  }
  return size
}

export function partnershipOf(id: CompanyId, clubs: ClubBusiness[], season?: number): Partnership | undefined {
  for (const club of clubs) {
    const deal = club.contracts.find((d) => d.id === id)
    if (!deal) continue
    return { team: club.team, venue: club.venue, annualUsd: deal.paidUsd ?? deal.annualUsd, endedOn: deal.endedOn, fill: club.fill, attendance: club.attendance,
      newInPlaceOf: deal.from === season ? deal.replaces : undefined, newBoard: deal.from === season && deal.added }
  }
}

/** `seasons` holds the clubs' books for the finished JBL seasons. */
export function companyResults(id: CompanyId, lastYear: number,
  seasons: Map<number, ClubBusiness[]>): FiscalYear[] {
  const entry = companyCatalog[id]
  const base = sponsorProfiles[id].employees * entry.perHead * 1000
  const trend = between(`${id}|trend`, -0.02, 0.08)
  return Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => {
    const year = FIRST_YEAR + i
    const partnership = partnershipOf(id, seasons.get(year) ?? [])
    // A full park sells a little more; a half-empty one hardly pays for the board
    const lift = partnership ? Math.min(0.03, Math.max(-0.005, (partnership.fill - 0.55) * 0.08)) : 0
    // A good or bad year for the whole company, on top of each line's own
    const mood = between(`${id}|${year}|mood`, -0.05, 0.05)
    // Scandals and recalls cost sales, and the profit on them
    const hit = (seasons.get(year) ?? []).flatMap((club) => club.incidents).find((t) => t.company === id)?.salesHit ?? 0
    const lines = entry.lines.map(([name, share, margin]) => {
      const drift = between(`${id}|${name}|drift`, -0.04, 0.05)
      const plain = base * share * grownSince2026(id, name, year, trend + drift)
        * (1 + mood + between(`${id}|${name}|${year}`, -0.06, 0.06))
      const sales = plain * (1 + lift) * (1 - hit)
      const kept = margin + mood * 0.5 - hit * 0.5 + between(`${id}|${name}|${year}|margin`, -0.035, 0.035)
      return { name, sales: Math.round(sales), profit: Math.round(sales * kept), extra: plain * lift }
    })
    const sales = lines.reduce((sum, l) => sum + l.sales, 0)
    // The sponsorship fee comes out of the company's profit
    const operatingProfit = lines.reduce((sum, l) => sum + l.profit, 0) - (partnership?.annualUsd ?? 0)
    return {
      year, partnership, sales, operatingProfit,
      ballparkSales: Math.round(lines.reduce((sum, l) => sum + l.extra, 0)),
      netProfit: Math.round(operatingProfit > 0 ? operatingProfit * (1 - TAX) : operatingProfit),
      lines: lines.map(({ name, sales: s, profit }) => ({ name, sales: s, profit })),
    }
  })
}

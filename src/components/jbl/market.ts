// Share prices of the sponsor companies. A price moves on the company's own news,
// the national mood, scandals, how the club it backs did, its yearly report and a
// little luck. Weekdays only.
import { brands } from "../record/sponsorBoards"
import { economyOn, isWeekday, roll, type CompanyKey } from "./economy"

export const MARKET_OPEN = "2026-04-01"
/** Reports on the season before come out on the first weekday from this day. */
const REPORT_DAY = "03-15"

export type Quote = { date: string; price: number }

export type MarketInput = {
  /** Companies caught in a scandal, and the day it came out. */
  scandals: { company: string; date: string }[]
  /** The club each company backs in a season: "year|company". */
  backers: Map<string, string>
  /** Who won on each day: "date|team". */
  results: Map<string, boolean>
  /** Sales growth in a company's report for a year, if the year's books are closed. */
  growth: (company: CompanyKey, year: number) => number | undefined
}

const nextDay = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

export function marketThrough(today: string, input: MarketInput) {
  const { events } = economyOn(today)
  const newsOn = new Map(events.map((e) => [e.date, e]))
  const scandals = new Set(input.scandals.map((s) => `${s.date}|${s.company}`))
  const companies = Object.keys(brands) as CompanyKey[]
  const quotes = new Map<CompanyKey, Quote[]>(companies.map((id) => [id, []]))
  const start = new Map(companies.map((id) => [id, 12 + roll(`${id}|start`) ** 2 * 140]))
  const price = new Map(start)
  const reported = new Set<number>()

  for (let date = MARKET_OPEN; date <= today; date = nextDay(date)) {
    if (!isWeekday(date)) continue
    const year = Number(date.slice(0, 4))
    const reportDay = date.slice(5) >= REPORT_DAY && !reported.has(year)
    if (reportDay) reported.add(year)
    const news = newsOn.get(date)

    for (const id of companies) {
      const now = price.get(id)!
      let move = (roll(`${date}|${id}|luck`) - 0.5) * 0.03
      // A slow pull back to where the company started keeps prices from running away
      move += Math.log(start.get(id)! / now) * 0.004
      move += (news?.nation ?? 0) * (0.004 + roll(`${id}|nerve`) * 0.006)
      move -= (news?.rate ?? 0) * 0.04
      if (news?.company === id) move += news.stock ?? 0
      if (scandals.has(`${date}|${id}`)) move -= 0.12 + roll(`${date}|${id}|scandal`) * 0.1
      const team = input.backers.get(`${year}|${id}`)
      const won = team === undefined ? undefined : input.results.get(`${date}|${team}`)
      if (won !== undefined) move += won ? 0.004 : -0.004
      // No report for the year the market opened in: it came out before
      if (reportDay && date > `${MARKET_OPEN.slice(0, 4)}-12-31`) {
        const growth = input.growth(id, year - 1)
        if (growth !== undefined) move += Math.min(0.15, Math.max(-0.15, growth * 1.2))
      }
      const next = Math.max(1, now * (1 + move))
      price.set(id, next)
      quotes.get(id)!.push({ date, price: next })
    }
  }
  return quotes
}

/** The change over the last `days` trading days, as a fraction. */
export function moveOver(quotes: Quote[], days: number) {
  const last = quotes.at(-1)
  const then = quotes.at(-1 - days)
  return last && then ? last.price / then.price - 1 : 0
}

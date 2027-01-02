import { getJblSchedule, JBL_SEASONS } from "../../api/jbl"
import { loadBusiness } from "./businessData"
import type { ClubBusiness } from "./business"
import { companyResults } from "./companies"
import { filterRevealedGames } from "./gameReveal"
import { economyOn } from "./economy"
import { marketThrough } from "./market"

export const todayDate = () => new Date().toLocaleDateString("en-CA")

/** Today's economy and every share price up to today. */
export async function loadMarket() {
  const today = todayDate()
  const seasons = JBL_SEASONS.filter((year) => year <= Number(today.slice(0, 4)))
  const books = new Map<number, ClubBusiness[]>()
  const results = new Map<string, boolean>()
  await Promise.all(seasons.map(async (year) => {
    const [clubs, schedule] = await Promise.all([loadBusiness(year), getJblSchedule(year)])
    books.set(year, clubs)
    for (const game of filterRevealedGames(schedule.filter((g) => g.finalScore))) {
      const { away, home } = game.finalScore!
      results.set(`${game.date}|${game.away}`, away > home)
      results.set(`${game.date}|${game.home}`, home > away)
    }
  }))
  const finished = new Map([...books].filter(([, clubs]) => clubs.length && clubs.every((c) => c.homeGames.length >= 81)))
  // Each season's own deals, so a company changing clubs leaves its old prices alone
  const backers = new Map([...books].flatMap(([year, clubs]) =>
    clubs.flatMap((club) => club.contracts.map((deal) => [`${year}|${deal.id}`, club.team] as const))))
  const scandals = [...books.values()].flatMap((clubs) => clubs.flatMap((club) => club.incidents))

  const quotes = marketThrough(today, {
    scandals, backers, results,
    growth: (id, year) => {
      if (!finished.has(year)) return undefined
      const years = companyResults(id, year, finished)
      return years.at(-1)!.sales / years.at(-2)!.sales - 1
    },
  })
  return { today, economy: economyOn(today), quotes }
}

export type Market = Awaited<ReturnType<typeof loadMarket>>

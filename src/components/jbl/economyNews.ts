// News from the economy: what happened, and the days a share price jumped or fell.
import { brands } from "../record/sponsorBoards"
import type { Market } from "./marketData"
import type { NewsItem } from "./news"

export function buildEconomyNews({ economy, quotes }: Market): NewsItem[] {
  const items: NewsItem[] = economy.events.map((e) => {
    const move = e.company ? quotes.get(e.company)?.findIndex((q) => q.date === e.date) ?? -1 : -1
    const list = e.company ? quotes.get(e.company)! : []
    const shares = move > 0 ? ` Shares ${list[move].price >= list[move - 1].price ? "rose" : "fell"} ${Math.abs((list[move].price / list[move - 1].price - 1) * 100).toFixed(1)}% to $${list[move].price.toFixed(2)}.` : ""
    return {
      id: e.id, date: e.date, category: "economy", importance: e.nation || e.rate ? 2 : 1,
      headline: e.headline, body: e.body + shares, teams: e.team ? [e.team] : [], company: e.company,
    }
  })

  // Big moves that no story of the day already explains
  const told = new Set(economy.events.map((e) => `${e.date}|${e.company}`))
  const first = economy.events[0]?.date ?? "9999"
  for (const [id, list] of quotes) {
    for (let i = 1; i < list.length; i++) {
      const { date, price } = list[i]
      const move = price / list[i - 1].price - 1
      if (date < first || Math.abs(move) < 0.08 || told.has(`${date}|${id}`)) continue
      items.push({
        id: `stock-${date}-${id}`, date, category: "economy", importance: 2, company: id, teams: [],
        headline: `${brands[id].name} shares ${move > 0 ? "jump" : "sink"} ${Math.abs(move * 100).toFixed(0)}%`,
        body: `The stock closed at $${price.toFixed(2)}.`,
      })
    }
  }
  return items
}

// What a sponsor is willing to pay for its board this season. Fees are reviewed each
// New Year from the company's last books, its news and the state of the economy, so
// company results and the clubs' income feed each other.
import type { brands } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import type { ClubBusiness } from "./business"
import { companyResults } from "./companies"
import { ECONOMY_START, economyOn } from "./economy"

export type FeeReview = { change: number; reason: string }

/** `before` is the finished season's books; nothing changes until New Year's Day of `season`. */
export function feeReview(season: number, today: string, before?: ClubBusiness[]) {
  const signing = `${season}-01-01`
  if (signing < ECONOMY_START || today < signing || !before?.length) return undefined
  const { rate, nation, events } = economyOn(signing)
  const books = before.every((club) => club.homeGames.length >= 81) ? new Map([[season - 1, before]]) : new Map()

  return (id: string, fee: number): FeeReview => {
    const years = companyResults(id as keyof typeof brands, season - 1, books)
    const [last, latest] = years.slice(-2)
    // Fees stand still when sales grow at their usual pace
    const parts: [number, string, string][] = [
      [(latest.sales / last.sales - 1 - 0.03) * 1.5, "after a strong sales year", "after a weak sales year"],
      [latest.netProfit < 0 ? -0.1 : 0, "", "after a loss"],
      [events.filter((e) => e.company === id).reduce((sum, e) => sum + (e.stock ?? 0), 0) * 0.5, "on good company news", "on bad company news"],
      [(nation - 100) * 0.01 - (rate - 4) * 0.04, "with money easier to come by", "with the economy tighter"],
      // A typical board takes 40% of the sponsorship budget; fees far from that drift back
      [season >= 2028 ? (sponsorProfiles[id as keyof typeof brands].annualSponsorshipBudgetUsd * 0.4 / fee - 1) * 0.12 : 0,
        "moving back up to its usual budget", "trimming back to its usual budget"],
    ]
    const total = parts.reduce((sum, [value]) => sum + value, 0)
    const [main, up, down] = parts.reduce((top, part) => (Math.abs(part[0]) > Math.abs(top[0]) ? part : top))
    return { change: Math.min(0.25, Math.max(-0.2, total)), reason: main >= 0 ? up : down }
  }
}

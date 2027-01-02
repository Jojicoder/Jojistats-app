import { getJblSchedule, JBL_SEASONS, jblTeamDivision } from "../../api/jbl"
import { leagueBusiness, type BusinessGame, type ClubBusiness } from "./business"
import { filterRevealedGames } from "./gameReveal"
import { demandOn } from "./economy"
import { feeReview } from "./sponsorBudget"

/** The schedule with scores only on the games whose results are out. */
async function revealedSchedule(season: number): Promise<BusinessGame[]> {
  const schedule = await getJblSchedule(season)
  const shown = new Set(filterRevealedGames(schedule.filter((g) => g.finalScore)).map((g) => g.gameId))
  return schedule.map((g) => ({ ...g, finalScore: shown.has(g.gameId) ? g.finalScore : null }))
}

/** One season's books, carrying ticket prices and sponsor deals over from the seasons before. */
export async function loadBusiness(season: number): Promise<ClubBusiness[]> {
  const before = JBL_SEASONS.includes(season - 1) ? await loadBusiness(season - 1) : undefined
  return leagueBusiness(season, await revealedSchedule(season), jblTeamDivision, before, demandOn,
    feeReview(season, new Date().toLocaleDateString("en-CA"), before))
}

// The Player of the Game is presented by one of the ballpark's sponsors, with a cheque.
import { useEffect, useState } from "react"
import { getJblAwards, JBL_SEASONS } from "../../api/jbl"
import { brands } from "../record/sponsorBoards"
import type { Awards, GameAward } from "./awards"
import { boardsOn, type ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"

export type HeroAward = GameAward & { sponsor: keyof typeof brands; sponsorName: string; prizeUsd: number }

const hash = (text: string) => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)

/** Which of the home park's sponsors presents each award. Parks with no board up give none. */
export function heroAwards(games: GameAward[], clubs: ClubBusiness[]): HeroAward[] {
  const byTeam = new Map(clubs.map((club) => [club.team, club]))
  return games.flatMap((award) => {
    const club = byTeam.get(award.home)
    const boards = club ? boardsOn(club, award.date).filter((id): id is string => Boolean(id)) : []
    if (!club || !boards.length) return []
    const sponsor = boards[hash(award.gameId) % boards.length] as keyof typeof brands
    const fee = club.contracts.find((deal) => deal.id === sponsor)?.annualUsd ?? 0
    // Half a percent of the yearly fee, and never less than $500
    return [{ ...award, sponsor, sponsorName: brands[sponsor].name, prizeUsd: Math.max(500, Math.round(fee * 0.005 / 100) * 100) }]
  })
}

export const prizeMoney = (usd: number) => `$${usd.toLocaleString("en-US")}`

/** Every award of a season. Callers decide which results may be shown yet. */
export function useHeroAwards(season: number) {
  const [awards, setAwards] = useState<HeroAward[]>([])

  useEffect(() => {
    let cancelled = false
    if (!JBL_SEASONS.includes(season)) return
    Promise.all([getJblAwards(season), loadBusiness(season)])
      .then(([file, clubs]) => {
        if (!cancelled) setAwards(file ? heroAwards((file as Awards).games, clubs) : [])
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [season])

  return awards
}

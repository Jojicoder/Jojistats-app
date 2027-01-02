// News stories for the Players of the Game and of the Week.
import type { ClubBusiness } from "./business"
import type { Awards, GameAward } from "./awards"
import { heroAwards, prizeMoney, type HeroAward } from "./heroAward"
import type { NewsItem } from "./news"

const nick = (team: string) => team.split(" ").slice(-1)[0]

const dayName = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })

const GAME_HEADLINES: ((a: GameAward) => string)[] = [
  (a) => `${a.player} is the Player of the Game`,
  (a) => a.pitcher ? `${a.player} shuts the door on the ${nick(a.opponent)}` : `${a.player} carries the ${nick(a.team)}`,
  (a) => `${a.player} leads ${nick(a.team)} past ${nick(a.opponent)}`,
  (a) => a.pitcher ? `${a.player} deals for the ${nick(a.team)}` : `A big day at the plate for ${a.player}`,
]

const variant = (id: string) => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0)

type Award = GameAward & Partial<HeroAward>

const presented = (a: Award) => a.sponsorName ? ` ${a.sponsorName} presented the ${prizeMoney(a.prizeUsd!)} prize.` : ""

const gameStory = (a: Award): NewsItem => ({
  id: `mvp-${a.gameId}`,
  date: a.date,
  category: "mvp",
  importance: 1,
  headline: GAME_HEADLINES[variant(a.gameId) % GAME_HEADLINES.length](a),
  body: `${a.player} (${a.line}) was named Player of the Game as the ${a.team} beat the ${a.opponent} ${a.score}.${presented(a)}`,
  company: a.sponsor,
  teams: [a.team, a.opponent],
  gameId: a.gameId,
})

/**
 * With a club chosen, one story for each of its wins. For the whole league, one a
 * day that names every game's player, so the magazine isn't buried in them.
 */
export function buildAwardNews(awards: Awards, revealed: (date: string) => boolean, club?: string,
  clubs: ClubBusiness[] = []): NewsItem[] {
  const sponsored = new Map(heroAwards(awards.games, clubs).map((a) => [a.gameId, a]))
  const games: Award[] = awards.games.filter((a) => revealed(a.date)).map((a) => sponsored.get(a.gameId) ?? a)
  const items: NewsItem[] = []

  if (club) {
    items.push(...games.filter((a) => a.team === club).map(gameStory))
  } else {
    const days = new Map<string, Award[]>()
    for (const a of games) days.set(a.date, [...days.get(a.date) ?? [], a])
    for (const [date, list] of days) {
      const [first, ...rest] = [...list].sort((a, b) => variant(a.gameId + date) % 97 - variant(b.gameId + date) % 97)
      const others = rest.map((a) => `${a.player} (${nick(a.team)}, ${a.line})`).join("; ")
      items.push({
        ...gameStory(first),
        id: `mvp-day-${date}`,
        headline: `Players of the Game, ${dayName(date)}`,
        body: `${first.player} (${nick(first.team)}, ${first.line}) led the ${first.team} past the ${first.opponent} ${first.score}.${presented(first)}${others ? ` Also honored: ${others}.` : ""}`,
      })
    }
  }

  for (const week of awards.weeks.filter((w) => revealed(w.date))) {
    for (const [slot, title, star] of [["batter", "Player", week.batter], ["pitcher", "Pitcher", week.pitcher]] as const) {
      if (!star) continue
      items.push({
        id: `week-${week.from}-${slot}`,
        date: week.date,
        category: "mvp",
        importance: 2,
        headline: `${title} of the Week: ${star.player}`,
        body: `${star.player} of the ${star.team} takes the honor for the week of ${dayName(week.from)}: ${star.line} in ${star.games} game${star.games === 1 ? "" : "s"}.`,
        teams: [star.team],
      })
    }
  }
  return items
}

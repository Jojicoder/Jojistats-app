// Trouble between sponsors and clubs. Like the rest of the books it is worked out from the
// schedule and results, so every visitor reads the same story, and nothing is known early.

/** 2026 was already published without any, so its books stay as they were. */
export const FIRST_INCIDENT_SEASON = 2027
/** How likely a sponsor is to run into trouble of its own in one season. */
const TROUBLE_ODDS = 0.08
const STREAK = 9
const STREAK_ODDS = 0.5

export type IncidentKind = "accounting" | "cash" | "remarks" | "streak" | "recall" | "leak"

export type Incident = {
  id: string
  company: string
  date: string
  kind: IncidentKind
  /** The deal is over; otherwise only the sponsor's nights are called off. */
  ends: boolean
  headline: string
  body: string
  /** What it does to the company's sales that year. */
  salesHit: number
}

type Story = {
  ends: boolean
  salesHit: number
  headline: (company: string, club: string) => string
  body: (company: string, club: string) => string
}

const STORIES: Record<IncidentKind, Story> = {
  accounting: { ends: true, salesHit: 0.12,
    headline: (c, club) => `${club} drop ${c} over accounting scandal`,
    body: (c, club) => `${c} admitted that it had overstated its sales. The ${club} ended the deal the same day and will take the board down.` },
  cash: { ends: true, salesHit: 0.15,
    headline: (c, club) => `${c} runs short of cash and quits the ${club}`,
    body: (c, club) => `${c} told the ${club} it can no longer make its payments. The contract is cancelled with the season still running.` },
  remarks: { ends: true, salesHit: 0.06,
    headline: (c, club) => `${club} cut ties with ${c} after executive's remarks`,
    body: (c, club) => `A ${c} executive mocked the club's supporters in a recorded speech. The ${club} called off the partnership.` },
  streak: { ends: true, salesHit: 0,
    headline: (c, club) => `${c} walks out on the ${club} mid-season`,
    body: (c, club) => `After ${STREAK} straight defeats, ${c} used a clause in its contract to leave the ${club}.` },
  recall: { ends: false, salesHit: 0.07,
    headline: (c) => `${c} announces a product recall`,
    body: (c, club) => `${c} is recalling a faulty batch. Its remaining promotion nights with the ${club} are off.` },
  leak: { ends: false, salesHit: 0.04,
    headline: (c) => `${c} apologizes for customer data leak`,
    body: (c, club) => `${c} says customer records were exposed. It has called off its remaining nights with the ${club} while it puts things right.` },
}

const OWN_TROUBLE: IncidentKind[] = ["accounting", "cash", "remarks", "recall", "leak"]

type Game = { date: string; away: string; home: string; finalScore?: { away: number; home: number } | null }

/** The first day a club lost its `STREAK`th game in a row. */
function slumpDate(team: string, ordered: Game[]) {
  let lost = 0
  for (const g of ordered) {
    if (!g.finalScore || (g.home !== team && g.away !== team)) continue
    const won = g.home === team ? g.finalScore.home > g.finalScore.away : g.finalScore.away > g.finalScore.home
    lost = won ? 0 : lost + 1
    if (lost === STREAK) return g.date
  }
}

/**
 * One club's incidents in a season so far. `ordered` is the whole schedule by date;
 * `chance` gives a stable number from 0 to 1 for a key.
 */
export function incidentsFor(season: number, team: string, sponsors: { id: string; name: string }[],
  ordered: Game[], chance: (key: string) => number): Incident[] {
  if (season < FIRST_INCIDENT_SEASON || !sponsors.length) return []
  const make = (sponsor: { id: string; name: string }, kind: IncidentKind, date: string): Incident => {
    const story = STORIES[kind]
    return {
      id: `incident-${season}-${sponsor.id}`, company: sponsor.id, date, kind, ends: story.ends,
      salesHit: story.salesHit, headline: story.headline(sponsor.name, team), body: story.body(sponsor.name, team),
    }
  }
  const found: Incident[] = []
  const slump = slumpDate(team, ordered)
  if (slump && chance(`${team}|${season}|streak`) < STREAK_ODDS) {
    found.push(make(sponsors[Math.floor(chance(`${team}|${season}|who`) * sponsors.length)], "streak", slump))
  }
  const home = ordered.filter((g) => g.home === team)
  for (const sponsor of sponsors) {
    if (found.some((i) => i.company === sponsor.id) || chance(`${sponsor.id}|${season}|trouble`) >= TROUBLE_ODDS) continue
    const game = home[Math.floor(chance(`${sponsor.id}|${season}|when`) * home.length)]
    // Not until that day has been played
    if (!game?.finalScore) continue
    found.push(make(sponsor, OWN_TROUBLE[Math.floor(chance(`${sponsor.id}|${season}|what`) * OWN_TROUBLE.length)], game.date))
  }
  return found.sort((a, b) => a.date.localeCompare(b.date))
}

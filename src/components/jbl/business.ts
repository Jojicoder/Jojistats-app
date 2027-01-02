// The business side of the league: crowds, ticket prices, sponsor contracts and club money.
// Everything here is worked out from the schedule and results, so it never changes a game
// and every visitor sees the same figures.
import { brands, extraSpot, LATER_BRANDS, placements } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import { incidentsFor, type Incident } from "./incidents"

export type BusinessGame = {
  gameId: string
  date: string
  away: string
  home: string
  venue: string
  /** Only games whose result may be shown carry a score. */
  finalScore?: { away: number; home: number } | null
}

type Market = { capacity: number; draw: number; ticket: number; payroll: number }

const m = (capacity: number, draw: number, ticket: number, payrollM: number): Market =>
  ({ capacity, draw, ticket, payroll: payrollM * 1e6 })

// `draw` is the share of seats a .500 club fills on an ordinary night.
const MARKETS: Record<string, Market> = {
  "Knights Field": m(32000, 0.56, 24, 38),
  "Queens Coliseum": m(42000, 0.58, 31, 56),
  "Iron Yard": m(36000, 0.64, 32, 54),
  "Wolf Den": m(44000, 0.62, 34, 62),
  "Eagle Park": m(28000, 0.66, 28, 42),
  "Fox Field": m(22000, 0.58, 21, 30),
  "Ferals Field": m(26000, 0.66, 26, 40),
  "Iron Works": m(30000, 0.6, 22, 36),
  "Colonial Field": m(24000, 0.58, 22, 32),
  "Canal Park": m(23000, 0.64, 25, 34),
  "Fairmount Field": m(34000, 0.54, 26, 44),
  "Stallions Field": m(40000, 0.6, 28, 52),
  "Ravens Nest": m(27000, 0.6, 33, 46),
  "Capitol Park": m(41000, 0.55, 30, 55),
  "Kings Yard": m(25000, 0.56, 21, 30),
  "Cannon Field": m(31000, 0.58, 27, 40),
  "Blaze Arena": m(29000, 0.6, 32, 48),
  "Silver Spring Stadium": m(33000, 0.55, 25, 41),
}

const HOME_GAMES = 81
const LEAGUE_SHARE = 24e6
const SPEND_PER_FAN = 12
const COST_PER_HOME_GAME = 250e3
const FRONT_OFFICE = 14e6

/** A stable number from 0 to 1 for a key. */
export function chance(key: string) {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0x5bd1e995)
  return ((hash ^ (hash >>> 15)) >>> 0) / 4294967296
}

export type Contract = {
  id: string
  name: string
  headquarters: string
  annualUsd: number
  from: number
  through: number
  /** The company that had this board before. */
  replaces?: string
  replacesId?: string
  /** The first deal on a board the park didn't have before. */
  added?: boolean
  /** How the fee was changed at New Year, and why. */
  review?: { change: number; reason: string }
  /** Set when the company stepped in during the season. */
  joinedOn?: string
  /** Set when the deal was broken off during the season, with what had been paid by then. */
  endedOn?: string
  paidUsd?: number
  /** Decided once the last season of the deal has been played. */
  outcome?: { kind: "raise" | "renew" | "end"; annualUsd: number }
}

const termOf = (id: string) => 1 + Math.floor(chance(`${id}|term`) * 5)

function signed(id: keyof typeof brands, from: number, term = termOf(id)): Contract {
  const profile = sponsorProfiles[id]
  const share = 0.25 + chance(`${id}|${from}|share`) * 0.35
  return {
    id, name: brands[id].name, headquarters: profile.headquarters,
    annualUsd: Math.round(profile.annualSponsorshipBudgetUsd * share / 1000) * 1000,
    from, through: from + term - 1,
  }
}

/** A deal already running when the books open: one to five seasons, one after another since 2026 or a little before. */
function openingDeal(id: keyof typeof brands, season: number) {
  const term = termOf(id)
  let from = 2026 - Math.floor(chance(`${id}|since`) * term)
  while (from + term - 1 < season) from += term
  return signed(id, from, term)
}

/**
 * Who holds each board this season. A company that walked away leaves its spot to one with
 * no board: first those that never had one, then those that have left another club.
 */
function holdersFor(venues: Map<string, string>, season: number,
  last: Map<string, ClubBusiness>, departed: Map<string, Set<string>>) {
  const holders = new Map([...venues].map(([team, venue]) => {
    const held: (string | null)[] = last.get(team)?.boards ?? (placements[venue] ?? []).map(([id]) => id)
    return [team, held.map((id) => id && departed.get(team)!.has(id) ? null : id)]
  }))
  // A club that won 60% of its games draws one more sponsor
  const grown = new Set([...venues].filter(([team, venue]) => {
    const prior = last.get(team)
    return prior && lastPct(prior) >= 0.6 && extraSpot(venue) && prior.boards.length === (placements[venue] ?? []).length
  }).map(([team]) => team))
  const taken = new Set([...holders.values()].flat())
  const original = new Set(Object.values(placements).flat().map(([id]) => id as string))
  const order = (team: string, id: string) =>
    (original.has(id) ? 2 : LATER_BRANDS.includes(id) ? 1 : 0) + chance(`${team}|${season}|${id}|offer`)
  const offer = (team: string) => {
    const id = Object.keys(brands).filter((id) => !taken.has(id) && !departed.get(team)!.has(id))
      .sort((a, b) => order(team, a) - order(team, b))[0]
    if (id) taken.add(id)
    return id ?? null
  }
  const teams = [...holders.keys()].sort()
  for (const team of teams) {
    const spots = holders.get(team)!
    spots.forEach((holder, i) => { if (!holder) spots[i] = offer(team) })
  }
  for (const team of teams) if (grown.has(team)) holders.set(team, [...holders.get(team)!, offer(team)])
  return holders
}

export type HomeGame = {
  gameId: string
  date: string
  away: string
  attendance: number
  ticketUsd: number
  soldOut: boolean
  /** A sponsor's promotion that night. */
  event?: string
}

const PROMOTIONS = ["Bobblehead Night", "Fireworks Night", "Kids Day", "Cap Giveaway", "Family Night", "Anniversary Night"]

/** Each sponsor puts on five nights a season at its club's park. */
function promotions(homeGames: BusinessGame[], holders: (string | null)[], season: number) {
  const events = new Map<string, string>()
  for (const id of holders) {
    if (!id) continue
    const name = brands[id as keyof typeof brands].name
    homeGames.filter((g) => !events.has(g.gameId))
      .sort((a, b) => chance(`${id}|${a.gameId}`) - chance(`${id}|${b.gameId}`))
      .slice(0, 5)
      .forEach((g, i) => events.set(g.gameId,
        `${name} ${PROMOTIONS[Math.floor(chance(`${id}|${season}|${i}|promo`) * PROMOTIONS.length)]}`))
  }
  return events
}

export type ClubBusiness = {
  team: string
  venue: string
  capacity: number
  wins: number
  losses: number
  homeGames: HomeGame[]
  attendance: number
  average: number
  /** Average share of seats filled. */
  fill: number
  sellouts: number
  averageTicket: number
  contracts: Contract[]
  /** Trouble with this season's sponsors, up to the latest day played. */
  incidents: Incident[]
  /** Who has each of the park's boards this season, in the order of `placements`. */
  boards: (string | null)[]
  /** Sponsors that have walked away from this club; they don't come back to it. */
  departed: string[]
  income: { tickets: number; concessions: number; sponsors: number; league: number }
  costs: { payroll: number; gamedays: number; frontOffice: number }
  revenue: number
  expenses: number
  profit: number
}

/** Who has a board up on a given day, once deals are broken off and newcomers step in. */
export function boardsOn(club: ClubBusiness, date: string): (string | null)[] {
  return club.boards.map((id) => {
    const deal = club.contracts.find((c) => c.id === id)
    if (deal?.joinedOn && date < deal.joinedOn) {
      const old = club.contracts.find((c) => c.id === deal.replacesId)
      return old?.endedOn && date <= old.endedOn ? old.id : null
    }
    return deal?.endedOn && date > deal.endedOn ? null : id
  })
}

const lastPct = (club?: ClubBusiness) =>
  club && club.wins + club.losses ? club.wins / (club.wins + club.losses) : 0.5

const MONTH_PULL: Record<number, number> = { 3: -0.04, 4: -0.05, 5: -0.02, 6: 0.02, 7: 0.07, 8: 0.04, 9: -0.01 }

/**
 * `games` is the whole schedule of one season; those without a score are still to come.
 * `before` is the season before: its records move ticket prices, and its renewals set the deals.
 */
export function leagueBusiness(season: number, games: BusinessGame[],
  divisionOf: (team: string) => string, before?: ClubBusiness[],
  /** How the times lift or cut a crowd on a game day; 1 is normal. */
  demand: (team: string, date: string) => number = () => 1,
  /** This New Year's change to a sponsor's fee, if fees have been reviewed. */
  review?: (company: string, fee: number) => { change: number; reason: string }): ClubBusiness[] {
  const lastClubs = new Map(before?.map((c) => [c.team, c]))
  const ordered = [...games].sort((a, b) => a.date.localeCompare(b.date) || a.gameId.localeCompare(b.gameId))
  const venues = new Map(ordered.map((g) => [g.home, g.venue]))
  const departed = new Map([...venues.keys()].map((team) => {
    const last = lastClubs.get(team)
    const walked = last?.contracts.filter((c) => c.outcome?.kind === "end").map((c) => c.id) ?? []
    return [team, new Set([...last?.departed ?? [], ...walked])]
  }))
  const holders = holdersFor(venues, season, lastClubs, departed)
  const incidents = new Map([...venues.keys()].map((team) => {
    const sponsors = holders.get(team)!.flatMap((id) => id ? [{ id, name: brands[id as keyof typeof brands].name }] : [])
    return [team, incidentsFor(season, team, sponsors, ordered, chance)]
  }))
  const events = new Map<string, string>()
  for (const team of venues.keys()) {
    const home = ordered.filter((g) => g.home === team)
    const nights = promotions(home, holders.get(team)!, season)
    // Nights still to come are called off when a sponsor gets into trouble
    for (const trouble of incidents.get(team)!) {
      const name = brands[trouble.company as keyof typeof brands].name
      for (const g of home) {
        if (g.date > trouble.date && nights.get(g.gameId)?.startsWith(`${name} `)) nights.delete(g.gameId)
      }
    }
    for (const [id, name] of nights) events.set(id, name)
  }

  const record = new Map<string, { w: number; l: number; last: number[] }>()
  const of = (team: string) => {
    let r = record.get(team)
    if (!r) record.set(team, r = { w: 0, l: 0, last: [] })
    return r
  }
  // Early records are pulled toward .500, so April crowds don't swing on a handful of games
  const pct = (team: string) => (of(team).w + 10) / (of(team).w + of(team).l + 20)
  const homeGames = new Map<string, HomeGame[]>()

  for (let i = 0; i < ordered.length;) {
    let end = i
    while (end < ordered.length && ordered[end].date === ordered[i].date) end++
    const day = ordered.slice(i, end).filter((g) => g.finalScore)
    // The gate is counted on the records going into the day
    for (const g of day) {
      const market = MARKETS[g.venue]
      if (!market) continue
      const list = homeGames.get(g.home) ?? []
      homeGames.set(g.home, list)
      const when = new Date(`${g.date}T12:00:00Z`)
      const weekday = when.getUTCDay()
      const weekend = weekday === 5 || weekday === 6 || weekday === 0
      const recent = of(g.home).last
      const ticket = Math.round(market.ticket * (1 + (lastPct(lastClubs.get(g.home)) - 0.5) * 0.5) + (weekend ? 3 : 0))
      const event = events.get(g.gameId)
      const fill = market.draw
        + (pct(g.home) - 0.5) * 1.3
        + (recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length - 0.5 : 0) * 0.08
        + (pct(g.away) - 0.5) * 0.25
        + (weekday === 5 || weekday === 6 ? 0.11 : weekday === 0 ? 0.05 : -0.04)
        + (MONTH_PULL[when.getUTCMonth() + 1] ?? 0)
        + (divisionOf(g.home) === divisionOf(g.away) ? 0.03 : 0)
        + (list.length === 0 ? 0.45 : 0)
        + (event ? 0.12 : 0)
        // Dearer seats than usual keep a few people at home
        - (ticket / market.ticket - 1) * 0.35
        + (chance(`${g.gameId}|crowd`) - 0.5) * 0.14
      const attendance = Math.round(market.capacity * Math.min(1, Math.max(0.18, fill * demand(g.home, g.date))))
      list.push({ gameId: g.gameId, date: g.date, away: g.away, attendance, ticketUsd: ticket,
        soldOut: attendance === market.capacity, event })
    }
    for (const g of day) {
      const { away, home } = g.finalScore!
      if (away === home) continue
      for (const [team, won] of [[g.home, home > away], [g.away, away > home]] as const) {
        const r = of(team)
        if (won) r.w++
        else r.l++
        r.last = [...r.last.slice(-9), won ? 1 : 0]
      }
    }
    i = end
  }

  const taken = new Set([...holders.values()].flat())
  return [...venues].flatMap(([team, venue]) => {
    const market = MARKETS[venue]
    if (!market) return []
    const list = homeGames.get(team) ?? []
    const { w, l } = of(team)
    const played = list.length / HOME_GAMES
    const attendance = list.reduce((sum, g) => sum + g.attendance, 0)
    const fill = list.length ? attendance / list.length / market.capacity : 0
    const finished = list.length > 0 && ordered.every((g) => (g.home !== team && g.away !== team) || g.finalScore)
    // A running deal stays as it is, a renewal takes the terms it announced, and a
    // newcomer signs from this season
    const prior = lastClubs.get(team)
    const carried = holders.get(team)!.flatMap((holder, i): Contract[] => {
      if (!holder) return []
      const id = holder as keyof typeof brands
      if (!prior) return [openingDeal(id, season)]
      const deal = prior.contracts.find((c) => c.id === id)
      if (!deal) {
        if (i >= prior.boards.length) return [{ ...signed(id, season), added: true }]
        const before = prior.boards[i] ?? placements[venue][i][0]
        return [{ ...signed(id, season), replaces: brands[before as keyof typeof brands].name }]
      }
      if (deal.through >= season) {
        return [{ ...deal, outcome: undefined, joinedOn: undefined, paidUsd: undefined, added: undefined }]
      }
      return [{ ...signed(id, season), annualUsd: deal.outcome?.annualUsd ?? deal.annualUsd }]
    })
    const troubles = incidents.get(team)!
    const reviewed = carried.map((c): Contract => {
      // The review is this season's alone; last year's note does not carry over
      const verdict = review?.(c.id, c.annualUsd)
      if (!verdict) return { ...c, review: undefined }
      return { ...c, review: verdict, annualUsd: Math.round(c.annualUsd * (1 + verdict.change) / 1000) * 1000 }
    })
    const contracts = reviewed.map((c): Contract => {
      const broken = troubles.find((t) => t.company === c.id && t.ends)
      if (broken) {
        const paidUsd = Math.round(c.annualUsd * list.filter((g) => g.date <= broken.date).length / HOME_GAMES)
        return { ...c, endedOn: broken.date, paidUsd, outcome: { kind: "end", annualUsd: 0 } }
      }
      if (!finished || c.through !== season) return c
      // A sponsor stays for a winner or a full house, and walks from neither
      const winning = w / Math.max(1, w + l)
      const kind = winning >= 0.54 || fill >= 0.72 ? "raise" : winning < 0.43 && fill < 0.52 ? "end" : "renew"
      const change = kind === "raise" ? 1.08 + chance(`${c.id}|${season}|raise`) * 0.17 : kind === "end" ? 0 : 1
      return { ...c, outcome: { kind, annualUsd: Math.round(c.annualUsd * change / 1000) * 1000 } }
    })
    // Two weeks after a deal is broken off, a company without a board may step in
    const boards = [...holders.get(team)!]
    for (const broken of troubles.filter((t) => t.ends)) {
      const slot = boards.indexOf(broken.company)
      const due = new Date(Date.parse(`${broken.date}T12:00:00Z`) + 14 * 864e5).toISOString().slice(0, 10)
      const first = list.find((g) => g.date >= due)
      if (slot < 0 || !first) continue
      const id = Object.keys(brands).filter((id) => !taken.has(id) && !departed.get(team)!.has(id))
        .sort((a, b) => chance(`${team}|${season}|${a}|standin`) - chance(`${team}|${season}|${b}|standin`))[0]
      if (!id) continue
      taken.add(id)
      const deal = signed(id as keyof typeof brands, season)
      contracts.push({ ...deal, joinedOn: first.date, replacesId: broken.company,
        replaces: brands[broken.company as keyof typeof brands].name,
        paidUsd: Math.round(deal.annualUsd * list.filter((g) => g.date >= first.date).length / HOME_GAMES) })
      boards[slot] = id
    }
    const income = {
      tickets: list.reduce((sum, g) => sum + g.attendance * g.ticketUsd, 0),
      concessions: attendance * SPEND_PER_FAN,
      sponsors: contracts.reduce((sum, c) => sum + (c.paidUsd ?? c.annualUsd * played), 0),
      league: LEAGUE_SHARE * played,
    }
    const costs = {
      payroll: market.payroll * played,
      gamedays: COST_PER_HOME_GAME * list.length,
      frontOffice: FRONT_OFFICE * played,
    }
    const revenue = income.tickets + income.concessions + income.sponsors + income.league
    const expenses = costs.payroll + costs.gamedays + costs.frontOffice
    return [{
      team, venue, capacity: market.capacity, wins: w, losses: l, homeGames: list, attendance,
      average: list.length ? Math.round(attendance / list.length) : 0,
      fill,
      sellouts: list.filter((g) => g.soldOut).length,
      averageTicket: attendance ? income.tickets / attendance : 0,
      contracts, incidents: troubles, boards, departed: [...departed.get(team)!], income, costs, revenue, expenses, profit: revenue - expenses,
    }]
  })
}

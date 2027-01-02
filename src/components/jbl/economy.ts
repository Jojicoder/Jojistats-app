// The JBL's made-up economy: an interest rate, the national mood, how each club's
// city is doing, and the events that move them. Everything follows from the date and
// the plan, so all visitors see the same world, the past never changes and nothing
// is worked out past the day asked for.
import { brands } from "../record/sponsorBoards"
import { planFor, type Plan } from "./economyPlan"

/** The first day things can happen: the 2027 offseason. */
export const ECONOMY_START = "2026-12-01"
/** From the day after this, the bank leans back toward the middle. */
const BANK_LEANS_AFTER = "2027-01-01"

export type CompanyKey = keyof typeof brands

export type EconomyEvent = {
  id: string
  date: string
  headline: string
  body: string
  team?: string
  company?: CompanyKey
  /** Change in the interest rate, in points. */
  rate?: number
  /** Change in the national index. */
  nation?: number
  /** Change in the club's city index. */
  city?: number
  /** One-day move in the company's share price, as a fraction. */
  stock?: number
}

export type Economy = {
  rate: number
  nation: number
  cities: Map<string, number>
  events: EconomyEvent[]
}

export const TEAMS_BY_CITY = [
  "Alexandria Cannons", "Anacostia Kings", "Bethesda Blaze", "Bronx Wolves", "Brooklyn Hammers", "Capitol Hill Senators",
  "Fairmount Rams", "Fishtown Ferals", "Georgetown Ravens", "Germantown Colonials", "Harlem Eagles", "Kensington Iron",
  "Manayunk Runners", "Newark Knights", "Queens Titans", "Silver Spring Ghosts", "South Philly Stallions", "Staten Island Foxes",
]
export const cityOf = (team: string) => team.split(" ").slice(0, -1).join(" ")

/** 0 to 1, fixed by the key. */
export function roll(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const between = (key: string, low: number, high: number) => low + roll(key) * (high - low)

type Make = (key: string, team: string, company: CompanyKey) => Omit<EconomyEvent, "id" | "date">
/** `room` is how far the rate can still move down (cuts) and up (rises), 1 being the middle. */
type Kind = { weight: (plan: Plan, room: { down: number; up: number }) => number; make: Make }

const KINDS: Kind[] = [
  // The whole country
  { weight: (p, room) => (p.pace === "growth" ? 5 : 2) * room.down, make: () => ({ rate: -0.25, nation: 1, headline: "Central bank cuts the interest rate",
    body: "Borrowing gets cheaper. Companies are expected to spend more, on ballpark boards among other things." }) },
  { weight: (_, room) => 3 * room.up, make: () => ({ rate: 0.25, nation: -1, headline: "Central bank raises the interest rate",
    body: "Loans cost more from today, and households are expected to watch what they spend." }) },
  { weight: (p) => (p.pace === "growth" ? 4 : 1), make: (key) => ({ nation: 3, headline: "Spending surges across the JBL cities",
    body: `${pickText(key, ["Shops report their best month in years", "Hiring is up in every district", "Restaurants are booked out"])}. Investors have noticed.` }) },
  { weight: (p) => (p.pace === "growth" ? 3 : 1), make: (key) => ({ nation: -4, headline: "Markets tumble on fears of a slowdown",
    body: `${pickText(key, ["A weak jobs report", "A surprise drop in orders", "Trouble at a large lender"])} sent shares down across the board.` }) },
  // A club's city
  { weight: () => 6, make: (_, team) => ({ team, city: 4, headline: `A big employer is coming to ${cityOf(team)}`,
    body: `Several hundred jobs are on the way, good news for crowds at the ${team}.` }) },
  { weight: () => 5, make: (_, team) => ({ team, city: -5, headline: `Layoffs hit ${cityOf(team)}`,
    body: `A major workplace is closing. The ${team} expect some families to cut back on nights out.` }) },
  { weight: (p) => (p.building === "keep" ? 6 : 2), make: (_, team) => ({ team, city: 2, headline: `${cityOf(team)} pays for repairs around the ballpark`,
    body: `New lighting, wider pavements and fresh paint on the walk to the ${team} park.` }) },
  { weight: (p) => (p.building === "build" ? 6 : 1), make: (_, team) => ({ team, city: 3, headline: `${cityOf(team)} studies a redevelopment by the park`,
    body: `Shops and homes could go up next to the ${team}. Nothing is decided, and some neighbors are already objecting.` }) },
  { weight: () => 4, make: (_, team) => ({ team, city: 2, headline: `Transit to the ${cityOf(team)} park improves`,
    body: `More trains and buses on game days should make the trip to see the ${team} easier.` }) },
  // A company
  { weight: () => 6, make: (key, _, company) => ({ company, stock: between(key, 0.06, 0.16), headline: `${brands[company].name} has a hit on its hands`,
    body: `The company says demand for its newest product has run well past plans.` }) },
  { weight: (p) => (p.companies === "local" ? 6 : 2), make: (key, _, company) => ({ company, stock: between(key, 0.03, 0.08), headline: `${brands[company].name} expands at home`,
    body: `A larger workshop and new local hires are planned.` }) },
  { weight: (p) => (p.companies === "newcomers" ? 6 : 2), make: (key, _, company) => ({ company, stock: between(key, 0.05, 0.14), headline: `An outside investor backs ${brands[company].name}`,
    body: `The money is meant for growth beyond the company's home market.` }) },
  { weight: (p) => (p.pace === "growth" ? 5 : 2), make: (key, _, company) => ({ company, stock: -between(key, 0.08, 0.2), headline: `${brands[company].name} admits it grew too fast`,
    body: `Cash is tight after a rapid expansion, and some projects are on hold.` }) },
  { weight: () => 4, make: (key, _, company) => ({ company, stock: -between(key, 0.05, 0.12), headline: `${brands[company].name} loses a major customer`,
    body: `A long-standing contract will not be renewed.` }) },
]

function pickText(key: string, options: string[]) {
  return options[Math.floor(roll(`${key}|text`) * options.length)]
}

const nextDay = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
export const isWeekday = (date: string) => {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay()
  return day !== 0 && day !== 6
}

// Worked out once, day after day, and remembered: `days[n]` is the end of the nth day
const days: { rate: number; nation: number; cities: Map<string, number>; count: number }[] = []
const history: EconomyEvent[] = []
const memo = new Map<string, Economy>()

function runThrough(today: string) {
  const companies = Object.keys(brands) as CompanyKey[]
  const last = days.at(-1)
  let rate = last?.rate ?? 4
  let nation = last?.nation ?? 100
  const cities = new Map(last?.cities ?? TEAMS_BY_CITY.map((team) => [team, 100]))

  for (let date = dayAt(days.length); date <= today; date = nextDay(date)) {
    // Good and bad times both wear off
    nation += (100 - nation) * 0.01
    for (const [team, index] of cities) cities.set(team, index + (100 - index) * 0.008)
    const remember = () => days.push({ rate, nation, cities: new Map(cities), count: history.length })

    const plan = planFor(Number(date.slice(0, 4)) + (date.slice(5, 7) >= "11" ? 1 : 0))
    if (!isWeekday(date) || roll(`${date}|any`) > (plan.pace === "growth" ? 0.55 : 0.4)) {
      remember()
      continue
    }
    const room = date > BANK_LEANS_AFTER ? { down: (rate - 2) / 2, up: (6 - rate) / 2 } : { down: 1, up: 1 }
    const total = KINDS.reduce((sum, kind) => sum + kind.weight(plan, room), 0)
    let at = roll(`${date}|kind`) * total
    const kind = KINDS.find((k) => (at -= k.weight(plan, room)) < 0) ?? KINDS[0]
    const team = TEAMS_BY_CITY[Math.floor(roll(`${date}|team`) * TEAMS_BY_CITY.length)]
    const company = companies[Math.floor(roll(`${date}|company`) * companies.length)]
    const event = { id: `economy-${date}`, date, ...kind.make(date, team, company) }

    // The bank does not move past these
    if (!(event.rate && (rate + event.rate < 2 || rate + event.rate > 6))) {
      rate += event.rate ?? 0
      nation = clamp(nation + (event.nation ?? 0), 85, 115)
      if (event.team) cities.set(event.team, clamp(cities.get(event.team)! + (event.city ?? 0), 85, 118))
      history.push(event)
    }
    remember()
  }
}

const dayAt = (n: number) => new Date(Date.parse(`${ECONOMY_START}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/** The economy as it stands at the end of `today`. */
export function economyOn(today: string): Economy {
  const known = memo.get(today)
  if (known) return known
  runThrough(today)
  const n = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${ECONOMY_START}T12:00:00Z`)) / 86_400_000)
  const day = days[n]
  const economy = day
    ? { rate: day.rate, nation: day.nation, cities: day.cities, events: history.slice(0, day.count) }
    : { rate: 4, nation: 100, cities: new Map(TEAMS_BY_CITY.map((team) => [team, 100])), events: [] }
  memo.set(today, economy)
  return economy
}

/** How much a club's crowd is lifted or cut by the times, on a game day. */
export function demandOn(team: string, date: string) {
  if (date < ECONOMY_START) return 1
  const { nation, cities } = economyOn(date)
  return 1 + ((cities.get(team) ?? 100) - 100) * 0.005 + (nation - 100) * 0.003
}

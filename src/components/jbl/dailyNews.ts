// A few small stories for every calendar day, so the magazine has something new even when
// no games are on. They are picked by the date, not stored: everyone reads the same issue,
// and tomorrow's isn't built until tomorrow. Nothing here changes a game or a roster.
import { brands } from "../record/sponsorBoards"
import { sponsorProfiles } from "../record/sponsorProfiles"
import { chance, type ClubBusiness } from "./business"
import { companyCatalog } from "./companyCatalog"
import { companyResults, type FiscalYear } from "./companies"
import type { NewsItem } from "./news"

/** The day after the 2027 draft, where the scheduled offseason stories run out. */
export const DAILY_START = "2026-12-02"

export type Rostered = { team: string; player: string; pitcher: boolean; ageAfter: number }

const nick = (team: string) => team.split(" ").slice(-1)[0]

function pick<T>(key: string, options: readonly T[]): T {
  return options[Math.floor(chance(key) * options.length)]
}

type Text = { headline: string; body: string }

type Who = (p: Rostered) => Text

const role = (p: Rostered) => p.pitcher ? "pitcher" : "hitter"

// Stories that fit any time of year, then the ones for winter and spring or for the season
const PLAYER_ALWAYS: Who[] = [
  (p) => ({ headline: `${p.player} runs a youth clinic`, body: `About ${40 + p.ageAfter * 2} children spent the morning with the ${p.team} ${role(p)}, mostly playing catch.` }),
  (p) => ({ headline: `Five questions for ${p.player}`, body: `Favorite road city, walk-up song, pregame meal: the ${nick(p.team)} ${role(p)} answers fans' mail.` }),
  (p) => ({ headline: `${p.player} visits a hospital ward`, body: `The ${nick(p.team)} ${role(p)} signed caps and stayed well past the scheduled hour.` }),
  (p) => ({ headline: `${p.player}'s superstition`, body: `Teammates say the ${nick(p.team)} ${role(p)} has eaten the same breakfast on every game day for years.` }),
  (p) => ({ headline: `${p.player} answers the radio call-in`, body: `An hour of questions for the ${nick(p.team)} ${role(p)}, including one from a caller who claimed to be a grade-school coach.` }),
  (p) => ({ headline: `What's in ${p.player}'s locker`, body: `A family photo, three pairs of shoes and a very old glove: a look at the ${p.team} ${role(p)}'s corner of the clubhouse.` }),
  (p) => ({ headline: `${p.player} learns to cook`, body: `The ${nick(p.team)} ${role(p)} reports that the first attempt set off the smoke alarm and the second was edible.` }),
  (p) => ({ headline: `${p.player} adopts a dog`, body: `The newest member of the ${nick(p.team)} ${role(p)}'s household has already chewed one batting glove.` }),
  (p) => ({ headline: `The music ${p.player} plays before games`, body: `Teammates have asked the ${nick(p.team)} ${role(p)} to hand over control of the clubhouse speaker.` }),
  (p) => ({ headline: `${p.player} and the mentor who mattered`, body: `At ${p.ageAfter}, the ${nick(p.team)} ${role(p)} still calls an old coach after hard days.` }),
]

const PLAYER_OFFSEASON: Who[] = [
  (p) => p.pitcher
    ? { headline: `${p.player} is working on a new grip`, body: `The ${nick(p.team)} pitcher has been trying a changed grip in winter bullpen sessions and says it is not ready for a game yet.` }
    : { headline: `${p.player} rebuilds a swing over the winter`, body: `The ${nick(p.team)} hitter has been working on staying back on off-speed pitches.` },
  (p) => ({ headline: `${p.player}: "I feel ready"`, body: `At ${p.ageAfter}, the ${nick(p.team)} ${role(p)} says the offseason work is on schedule.` }),
  (p) => ({ headline: `${p.player} changes the routine`, body: `More sleep, less weight room: the ${p.team} ${role(p)} is trying a lighter program this year.` }),
  (p) => ({ headline: `${p.player} goes home for the winter`, body: `The ${nick(p.team)} ${role(p)} has been throwing with friends on a high-school field.` }),
  (p) => ({ headline: `${p.player} sets a goal`, body: `The ${nick(p.team)} ${role(p)} wrote one number on a card for next season and will not say what it is.` }),
  (p) => p.pitcher
    ? { headline: `${p.player} adds long toss to the winter`, body: `The ${nick(p.team)} pitcher wants more carry on the fastball by Opening Day.` }
    : { headline: `${p.player} works on footwork`, body: `The ${nick(p.team)} hitter has spent part of the winter on first-step drills in the field.` },
]

const PLAYER_SEASON: Who[] = [
  (p) => p.pitcher
    ? { headline: `${p.player} stays late in the bullpen`, body: `The ${nick(p.team)} pitcher has been adding a few throws after practice to steady the release point.` }
    : { headline: `${p.player} takes extra swings`, body: `The ${nick(p.team)} hitter was the first one in the cage again.` },
  (p) => ({ headline: `${p.player} on the long road trips`, body: `Books, cards and early nights: how the ${nick(p.team)} ${role(p)} gets through the schedule.` }),
  (p) => ({ headline: `Film study with ${p.player}`, body: `The ${p.team} ${role(p)} has been going back over old at-bats with the coaches.` }),
  (p) => ({ headline: `${p.player} signs until the lights go out`, body: `The ${nick(p.team)} ${role(p)} stayed along the rail long after batting practice.` }),
  (p) => p.pitcher
    ? { headline: `${p.player} and the catcher's meeting`, body: `The ${nick(p.team)} pitcher has been going through hitters one by one before each series.` }
    : { headline: `${p.player} tries a lighter bat`, body: `The ${nick(p.team)} hitter says the difference is an ounce and a lot of confidence.` },
  (p) => ({ headline: `${p.player}'s pregame routine, minute by minute`, body: `The ${nick(p.team)} ${role(p)} arrives early and keeps the same order every day.` }),
]

type Club = (team: string) => Text

const CLUB_ALWAYS: Club[] = [
  (team) => ({ headline: `${nick(team)} add a new dish to the concourse`, body: `The ${team} tasted eleven candidates before settling on one. The recipe stays a secret for now.` }),
  (team) => ({ headline: `${nick(team)} collect gloves for local schools`, body: `Used gloves can be dropped at the ${team} ticket office.` }),
  (team) => ({ headline: `${nick(team)} design a new alternate cap`, body: `The ${team} are asking fans to vote between two colors.` }),
  (team) => ({ headline: `${nick(team)} name a fan of the month`, body: `This month's pick has kept a handwritten scorebook of ${team} games for years.` }),
  (team) => ({ headline: `${nick(team)} open the doors to a blood drive`, body: `The ${team} concourse served as a donation site, with players greeting donors.` }),
  (team) => ({ headline: `${nick(team)} add seats for wheelchair users`, body: `The ${team} are reworking two sections behind the infield.` }),
  (team) => ({ headline: `${nick(team)} put old photographs on display`, body: `Fans lent the ${team} pictures for a wall near the main gate.` }),
]

const CLUB_OFFSEASON: Club[] = [
  (team) => ({ headline: `${nick(team)} open a fan ticket lottery`, body: `The ${team} will draw names for a block of lower-level seats at the home opener.` }),
  (team) => ({ headline: `${nick(team)} clubhouse gets a makeover`, body: `New lockers and a bigger video room are going in at the ${team} park.` }),
  (team) => ({ headline: `${nick(team)} invite season-ticket holders to the field`, body: `Fans will be able to walk the warning track and sit in the home dugout.` }),
  (team) => ({ headline: `${nick(team)} grounds crew relays the infield`, body: `The ${team} are replacing the clay around the bases before spring.` }),
  (team) => ({ headline: `${nick(team)} take the mascot on a winter tour`, body: `The ${team} are visiting libraries and recreation centers before spring.` }),
  (team) => ({ headline: `${nick(team)} release next season's giveaway ideas`, body: `Bobbleheads, blankets and one lunchbox are on the ${team} shortlist.` }),
]

const CLUB_SEASON: Club[] = [
  (team) => ({ headline: `${nick(team)} mascot has a busy week`, body: `Three schools, one parade and a wedding: the ${team} mascot's calendar is full.` }),
  (team) => ({ headline: `${nick(team)} let a young fan call the lineup`, body: `A contest winner announced the ${team} batting order over the park's speakers.` }),
  (team) => ({ headline: `Behind the scenes with the ${nick(team)} grounds crew`, body: `The ${team} crew starts dragging the infield hours before the gates open.` }),
  (team) => ({ headline: `${nick(team)} keep the gates open late`, body: `Children ran the bases after the ${team} game while parents waited along the foul line.` }),
  (team) => ({ headline: `${nick(team)} bullpen has a new tradition`, body: `${team} relievers now pass around a plastic trophy. Nobody will explain the rules.` }),
]

type Company = {
  name: string
  city: string
  line: string
  employees: number
  /** Another advertiser, for stories that need two. */
  other: string
  /** Last year's books. */
  results: FiscalYear
  before: FiscalYear
  /** Set when the company has a board this season. */
  club?: { team: string; through: number; player?: string }
}

const money = (usd: number) => {
  const v = Math.abs(usd)
  return v >= 1e9 ? `$${(v / 1e9).toFixed(2)} billion` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)} million`
    : `$${Math.round(v / 1000).toLocaleString("en-US")},000`
}

type Story = (c: Company) => Text

const COMPANY: Story[] = [
  (c) => ({ headline: `${c.name} shows a new idea in ${c.line.toLowerCase()}`, body: `${c.name} previewed the next version to a small group in ${c.city}, with no release date yet.` }),
  (c) => ({ headline: `${c.name} is hiring in ${c.city.split(",")[0]}`, body: `The company, ${c.employees.toLocaleString("en-US")} strong, has posted openings in its ${c.line.toLowerCase()} team.` }),
  (c) => ({ headline: `${c.name} and ${c.other} team up`, body: `The two JBL advertisers say they will work on a joint offer. ${c.name} brings its ${c.line.toLowerCase()} business.` }),
  (c) => ({ headline: `${c.name} names a new head of ${c.line.toLowerCase()}`, body: `The appointment in ${c.city} is meant to speed up a part of the business the company is betting on.` }),
  (c) => ({ headline: `${c.name} backs a youth league`, body: `${c.name} will pay for uniforms and equipment for teams around ${c.city}.` }),
  (c) => ({ headline: `${c.name} rolls out a new ad campaign`, body: `Posters went up around ${c.city.split(",")[0]} this week, built around its ${c.line.toLowerCase()}.` }),
]

// The annual report, for the months when they come out
const REPORT: Story[] = [
  (c) => ({
    headline: c.results.netProfit < 0 ? `${c.name} posts a loss for ${c.results.year}`
      : c.results.sales >= c.before.sales ? `${c.name} grows sales to ${money(c.results.sales)}`
      : `${c.name} sales slip to ${money(c.results.sales)}`,
    body: `For ${c.results.year}, ${c.name} reported sales of ${money(c.results.sales)}, against ${money(c.before.sales)} a year earlier, and a net ${c.results.netProfit < 0 ? "loss" : "profit"} of ${money(c.results.netProfit)}.`,
  }),
  (c) => {
    const best = [...c.results.lines].sort((a, b) => b.profit - a.profit)[0]
    return { headline: `What makes money at ${c.name}? ${best.name}`,
      body: `${best.name} brought in ${money(best.sales)} of sales in ${c.results.year} and was the company's biggest earner.` }
  },
]

const PARTNER: ((c: Company, club: NonNullable<Company["club"]>) => Text)[] = [
  (c, club) => ({ headline: `${c.name} plans ${nick(club.team)} limited editions`, body: `A run in ${nick(club.team)} colors from ${c.name} is due at the park this season.` }),
  (c, club) => ({ headline: `${c.name} wants a bigger night at the ${nick(club.team)} park`, body: `The sponsor is sketching out giveaways for its promotion dates with the ${club.team}.` }),
  (c, club) => club.player
    ? { headline: `${club.player} fronts ${c.name}'s new ad`, body: `The ${nick(club.team)} player spent a day filming for the ${c.name} campaign. "I mostly had to hold things," the player said.` }
    : { headline: `${c.name} films at the ${nick(club.team)} park`, body: `A crew spent the day shooting a commercial in the empty stands.` },
  (c, club) => ({ headline: `How long will ${c.name} stay with the ${nick(club.team)}?`, body: `The current deal runs through ${club.through}. The company says it will judge it on crowds and on how the ${nick(club.team)} play.` }),
]

const isDay = (date: Date) => date.toISOString().slice(0, 10)

/** Every daily story from `DAILY_START` through `today`. */
export function buildDailyNews(today: string, roster: Rostered[], clubs: ClubBusiness[],
  finished: Map<number, ClubBusiness[]>): NewsItem[] {
  const teams = clubs.map((c) => c.team).sort()
  const companies = Object.keys(brands) as (keyof typeof brands)[]
  const items: NewsItem[] = []
  const books = new Map<string, FiscalYear[]>()
  const booksOf = (id: keyof typeof brands, year: number) => {
    const key = `${id}|${year}`
    let years = books.get(key)
    if (!years) books.set(key, years = companyResults(id, year, finished))
    return years
  }

  // Boards that change hands are announced over the first days of the new year
  const year = Number(today.slice(0, 4))
  clubs.flatMap((club) => club.contracts.filter((d) => d.from === year && !d.joinedOn && (d.replaces || d.added))
    .map((deal) => ({ deal, team: club.team, venue: club.venue })))
    .forEach(({ deal, team, venue }, i) => {
      const date = `${year}-01-${String(i + 1).padStart(2, "0")}`
      if (date > today) return
      items.push({ id: `daily-${date}-signing`, company: deal.id, date, category: "sponsors", importance: 2, teams: [team],
        headline: deal.replaces ? `${deal.name} takes over ${deal.replaces}'s spot at ${venue}`
          : `${deal.name} is the newest ${nick(team)} sponsor`,
        body: `${deal.name} of ${deal.headquarters} ${deal.replaces ? "moves in" : "gets a new board"} at ${venue} for ${year}.` })
    })

  // Fees are reviewed at New Year; the big moves make the news
  const signing = `${year}-01-01`
  if (signing <= today) {
    for (const club of clubs) {
      for (const deal of club.contracts) {
        const change = deal.review?.change ?? 0
        if (Math.abs(change) < 0.1) continue
        items.push({ id: `daily-${signing}-fee-${deal.id}`, date: signing, category: "sponsors", importance: 2, company: deal.id, teams: [club.team],
          headline: `${deal.name} ${change > 0 ? "raises" : "cuts"} its ${nick(club.team)} deal by ${Math.abs(change * 100).toFixed(0)}%`,
          body: `${deal.name} will pay the ${club.team} ${money(deal.annualUsd)} in ${year}, ${deal.review!.reason}.` })
      }
    }
  }

  for (const day = new Date(`${DAILY_START}T12:00:00Z`); isDay(day) <= today; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = isDay(day)
    const month = day.getUTCMonth() + 1
    const offseason = month >= 11 || month <= 3
    const add = (kind: string, category: "daily" | "sponsors", text: Text, team?: string, company?: string) =>
      items.push({ id: `daily-${date}-${kind}`, date, category, importance: 1, teams: team ? [team] : [], company, ...text })

    if (roster.length) {
      const player = pick(`${date}|player`, roster)
      add("player", "daily", pick(`${date}|player-story`, [...PLAYER_ALWAYS, ...offseason ? PLAYER_OFFSEASON : PLAYER_SEASON])(player), player.team)
    }
    if (teams.length) {
      const team = pick(`${date}|club`, teams)
      add("club", "daily", pick(`${date}|club-story`, [...CLUB_ALWAYS, ...offseason ? CLUB_OFFSEASON : CLUB_SEASON])(team), team)
    }
    // Two sponsor stories: one about a company at a ballpark, one about any of them
    const boards = clubs.flatMap((c) => c.contracts.filter((d) => !d.joinedOn)
      .map((d) => ({ id: d.id as keyof typeof brands, team: c.team, through: d.through })))
    const first = boards.length ? pick(`${date}|partner`, boards).id : undefined
    const second = pick(`${date}|company`, companies.filter((id) => id !== first))
    for (const [slot, id] of [["partner", first], ["company", second]] as const) {
      if (!id) continue
      const deal = boards.find((b) => b.id === id)
      const years = booksOf(id, day.getUTCFullYear() - 1)
      const players = roster.filter((p) => p.team === deal?.team)
      const company: Company = {
        name: brands[id].name, city: sponsorProfiles[id].headquarters, employees: sponsorProfiles[id].employees,
        line: pick(`${date}|${slot}|line`, companyCatalog[id].lines)[0],
        other: brands[pick(`${date}|${slot}|other`, companies.filter((o) => o !== id))].name,
        results: years[years.length - 1], before: years[years.length - 2],
        club: deal && { team: deal.team, through: deal.through,
          player: players.length ? pick(`${date}|face`, players).player : undefined },
      }
      const text = slot === "partner" && company.club
        ? pick(`${date}|partner-story`, PARTNER)(company, company.club)
        : pick(`${date}|company-story`, [...COMPANY, ...month <= 3 || month === 12 ? REPORT : []])(company)
      add(slot, "sponsors", text, deal?.team, id)
    }
  }
  return items
}

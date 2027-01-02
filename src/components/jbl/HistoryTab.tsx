// A club's history: season by season, its records and how it has done against its rival.
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getJblPlayoffs, getJblPool, getJblSchedule, JBL_SEASONS, jblTeamDivision } from "../../api/jbl"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { ALL_TEAMS } from "../../sim/jblSeason"
import type { ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"
import { clubTones } from "./clubStyle"
import { filterRevealedGames, isGameTimeRevealed } from "./gameReveal"
import { formatInnings } from "./innings"
import { ordinal } from "./insights"
import type { PlayoffsJson } from "./playoffs"
import { POOL_VERSION } from "./pool"
import { fmtAvg } from "./stats"
import { TEAM_FACTS } from "./teamFacts"
import { teamLogoUrl } from "./teamTheme"
import type { SimBatter, SimPitcher } from "./types"

type Game = { date: string; gameId: string; away: string; home: string; score: { away: number; home: number } }
type Year = {
  season: number
  clubs: ClubBusiness[]
  games: Game[]
  batters: SimBatter[]
  pitchers: SimPitcher[]
  playoffs: PlayoffsJson | null
}

async function loadYear(season: number): Promise<Year> {
  const [clubs, schedule, pool, playoffs] = await Promise.all([
    loadBusiness(season), getJblSchedule(season), getJblPool(season).catch(() => null),
    getJblPlayoffs(season).catch(() => null),
  ])
  const games = filterRevealedGames(schedule.filter((g) => g.finalScore))
    .map((g) => ({ date: g.date, gameId: g.gameId, away: g.away, home: g.home, score: g.finalScore! }))
  const snapshot = pool?.version === POOL_VERSION ? pool.snapshots.find((s) => isGameTimeRevealed(s.through)) : undefined
  return { season, clubs, games, batters: snapshot?.batters ?? [], pitchers: snapshot?.pitchers ?? [], playoffs: playoffs as PlayoffsJson | null }
}

const money = (usd: number) => `${usd < 0 ? "−" : ""}$${(Math.abs(usd) / 1e6).toFixed(1)}M`

/** Where a club finished in its division, and how far it went afterwards. */
function finishOf(year: Year, team: string) {
  const pct = (c: ClubBusiness) => (c.wins + c.losses ? c.wins / (c.wins + c.losses) : 0)
  const club = year.clubs.find((c) => c.team === team)!
  const place = 1 + year.clubs.filter((c) => jblTeamDivision(c.team) === jblTeamDivision(team) && pct(c) > pct(club)).length
  const series = year.playoffs?.series ?? []
  const post = year.playoffs?.champion === team ? "JBL champions"
    : !year.playoffs?.seeds?.some((s) => s.team === team) ? "—"
    : series.some((s) => s.id === "final" && s.wins?.[team] !== undefined) ? "Lost the final" : "Out in the playoffs"
  return { club, place, post }
}

/** The best single season any of the club's players has had. */
function records(years: Year[], team: string) {
  const batters = years.flatMap((y) => y.batters.filter((p) => p.team === team && p.name !== "Automatic Runner").map((p) => ({ ...p, season: y.season })))
  const pitchers = years.flatMap((y) => y.pitchers.filter((p) => p.team === team).map((p) => ({ ...p, season: y.season })))
  const top = <T,>(rows: T[], value: (r: T) => number, low = false) =>
    [...rows].sort((a, b) => (low ? value(a) - value(b) : value(b) - value(a)))[0]
  const row = <T extends { name: string; season: number }>(label: string, holder: T | undefined, show: (p: T) => string) =>
    holder ? [{ label, name: holder.name, season: holder.season, value: show(holder) }] : []
  return [
    ...row("Batting average", top(batters.filter((p) => p.pa >= 502), (p) => p.avg), (p) => fmtAvg(p.avg)),
    ...row("Home runs", top(batters, (p) => p.hr), (p) => String(p.hr)),
    ...row("Runs batted in", top(batters, (p) => p.rbi), (p) => String(p.rbi)),
    ...row("Stolen bases", top(batters, (p) => p.sb), (p) => String(p.sb)),
    ...row("Wins", top(pitchers, (p) => p.w), (p) => String(p.w)),
    ...row("Earned run average", top(pitchers.filter((p) => p.ip >= 162), (p) => p.era, true), (p) => p.era.toFixed(2)),
    ...row("Saves", top(pitchers, (p) => p.sv), (p) => String(p.sv)),
    ...row("Innings pitched", top(pitchers, (p) => p.ip), (p) => formatInnings(p.ip)),
  ]
}

export default function HistoryTab({ selectedTeamName }: { selectedTeamName?: string }) {
  const [years, setYears] = useState<Year[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [picked, setPicked] = useState(ALL_TEAMS[0])
  const keepSeason = useKeepJblSeason()
  const team = selectedTeamName || picked

  useEffect(() => {
    Promise.all(JBL_SEASONS.map((season) => loadYear(season).catch(() => null)))
      // A season joins the history with its first result
      .then((all) => setYears(all.filter((y): y is Year => Boolean(y?.games.length)).sort((a, b) => b.season - a.season)))
      .catch(() => setFailed(true))
  }, [])

  if (failed) return <p className="p-4 text-sm text-gray-500">The club histories could not be loaded.</p>
  if (!years) return <p className="p-4 text-sm text-gray-500">Loading...</p>

  const tones = clubTones(team)
  const facts = TEAM_FACTS[team]
  const seasons = years.filter((y) => y.clubs.some((c) => c.team === team)).map((y) => ({ season: y.season, ...finishOf(y, team) }))
  const titles = seasons.filter((s) => s.post === "JBL champions")
  const total = seasons.reduce((sum, s) => ({ w: sum.w + s.club.wins, l: sum.l + s.club.losses }), { w: 0, l: 0 })
  const meetings = years.flatMap((y) => y.games).filter((g) =>
    (g.home === team && g.away === facts?.rival) || (g.away === team && g.home === facts?.rival))
    .sort((a, b) => b.date.localeCompare(a.date))
  const wonMeeting = (g: Game) => (g.home === team ? g.score.home > g.score.away : g.score.away > g.score.home)
  const wins = meetings.filter(wonMeeting).length

  return (
    <div className="space-y-5">
      {!selectedTeamName && (
        <label className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-sm font-bold shadow-sm">
          Club
          <select value={picked} onChange={(e) => setPicked(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-normal">
            {[...ALL_TEAMS].sort().map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-4 rounded-2xl p-5 text-white shadow-md" style={{ ...tones.band, borderBottom: `4px solid ${tones.bright}` }}>
        <img src={teamLogoUrl(team)} alt="" className="h-20 w-20 object-contain drop-shadow-lg" />
        <div className="min-w-0 flex-1">
          <h2 className="display-type text-3xl leading-none text-white">{team}</h2>
          {facts && <p className="mt-1 text-sm text-white/80">Founded {facts.founded} · {facts.home}</p>}
          {facts && <p className="mt-1 max-w-2xl text-sm text-white/80">{facts.story}</p>}
        </div>
        <dl className="flex gap-6 text-center">
          <div><dt className="text-xs uppercase tracking-widest" style={{ color: tones.glow }}>Titles</dt><dd className="text-3xl font-extrabold">{titles.length}</dd></div>
          <div><dt className="text-xs uppercase tracking-widest" style={{ color: tones.glow }}>Since 2026</dt><dd className="text-3xl font-extrabold">{total.w}-{total.l}</dd></div>
        </dl>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="jbl-section">Season by season</h2>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-slate-500">
                {["Season", "W-L", "Division", "Postseason", "Avg crowd", "Revenue", "Profit"].map((label, i) => (
                  <th key={label} className={`px-2 py-1 ${i ? "text-right" : "text-left"}`}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {seasons.map((s) => (
                <tr key={s.season} className="border-b border-gray-50">
                  <td className="px-2 py-2 font-bold">{s.season}</td>
                  <td className="px-2 text-right font-mono">{s.club.wins}-{s.club.losses}</td>
                  <td className="px-2 text-right">{ordinal(s.place)}</td>
                  <td className={`px-2 text-right ${s.post === "JBL champions" ? "font-bold text-amber-700" : ""}`}>{s.post}</td>
                  <td className="px-2 text-right font-mono">{s.club.average.toLocaleString("en-US")}</td>
                  <td className="px-2 text-right font-mono">{money(s.club.revenue)}</td>
                  <td className={`px-2 text-right font-mono ${s.club.profit < 0 ? "text-red-700" : ""}`}>{money(s.club.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="jbl-section">Club records</h2>
          <p className="text-sm text-slate-600">The best single season in each category.</p>
          <ul className="mt-2 text-sm">
            {records(years, team).map((r) => (
              <li key={r.label} className="grid grid-cols-[9rem_1fr_auto] gap-3 border-b border-gray-50 py-2">
                <span className="text-slate-500">{r.label}</span>
                <Link className="font-bold hover:underline" to={keepSeason(`/jbl?${new URLSearchParams({ view: "players", team, player: r.name })}`)}>{r.name}</Link>
                <span className="text-right"><b className="font-mono">{r.value}</b> <span className="text-xs text-slate-500">{r.season}</span></span>
              </li>
            ))}
          </ul>
        </section>

        {facts && (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="jbl-section">The rivalry</h2>
            <div className="mt-2 flex items-center justify-center gap-5">
              <img src={teamLogoUrl(team)} alt={team} className="h-16 w-16 object-contain" />
              <span className="font-mono text-3xl font-extrabold">{wins}-{meetings.length - wins}</span>
              <img src={teamLogoUrl(facts.rival)} alt={facts.rival} className="h-16 w-16 object-contain" />
            </div>
            <p className="mt-1 text-center text-sm text-slate-600">Against the {facts.rival} since 2026</p>
            <ul className="mt-2 text-sm">
              {meetings.slice(0, 6).map((g) => (
                <li key={g.gameId} className="border-b border-gray-50 py-1.5">
                  <Link to={keepSeason(`/jbl/games/${g.gameId}?result=1`)} className="flex justify-between gap-3 hover:underline">
                    <span className="font-mono text-xs text-slate-500">{g.date}</span>
                    <span className="flex-1">{g.away} {g.score.away} – {g.score.home} {g.home}</span>
                    <b className={wonMeeting(g) ? "text-emerald-700" : "text-red-700"}>{wonMeeting(g) ? "W" : "L"}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

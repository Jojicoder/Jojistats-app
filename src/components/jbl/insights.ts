// Numbers that describe a club or a player beyond the basic stat line:
// league ranks, records by situation, streaks and best games.
import { battingRawGameLog, pitchingRawGameLog } from "./stats"
import type { JblGameJson } from "../../sim/jblJsonTypes"
import type { SimBatter, SimPitcher } from "./types"

export type Record_ = { wins: number; losses: number }

export function ordinal(n: number) {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"
  return `${n}${tail}`
}

type Totals = {
  avg: number; obp: number; slg: number; ops: number; hr: number; rbi: number; sb: number; kPct: number; bbPct: number
  era: number; whip: number; k9: number; bb9: number; ip: number; sv: number
}

const weighted = <T,>(rows: T[], value: (r: T) => number, weight: (r: T) => number) => {
  const total = rows.reduce((sum, r) => sum + weight(r), 0)
  return total > 0 ? rows.reduce((sum, r) => sum + value(r) * weight(r), 0) / total : 0
}
const sum = <T,>(rows: T[], value: (r: T) => number) => rows.reduce((total, r) => total + value(r), 0)

// Weighted by playing time, since only rate stats are exported per player
function clubTotals(batters: SimBatter[], pitchers: SimPitcher[]): Totals {
  const pa = (p: SimBatter) => p.pa
  const ip = (p: SimPitcher) => p.ip
  return {
    avg: weighted(batters, (p) => p.avg, (p) => p.ab),
    obp: weighted(batters, (p) => p.obp, pa),
    slg: weighted(batters, (p) => p.slg, (p) => p.ab),
    ops: weighted(batters, (p) => p.ops, pa),
    hr: sum(batters, (p) => p.hr),
    rbi: sum(batters, (p) => p.rbi),
    sb: sum(batters, (p) => p.sb),
    kPct: weighted(batters, (p) => p.kPct, pa),
    bbPct: weighted(batters, (p) => p.bbPct, pa),
    era: weighted(pitchers, (p) => p.era, ip),
    whip: weighted(pitchers, (p) => p.whip, ip),
    k9: weighted(pitchers, (p) => p.k9, ip),
    bb9: weighted(pitchers, (p) => p.bb9, ip),
    ip: sum(pitchers, ip),
    sv: sum(pitchers, (p) => p.sv),
  }
}

const LOWER_IS_BETTER = new Set<keyof Totals>(["kPct", "era", "whip", "bb9"])

/** A club's totals and where each stands among all clubs. */
export function clubRanks(batters: SimBatter[], pitchers: SimPitcher[], team: string) {
  const teams = [...new Set([...batters, ...pitchers].map((p) => p.team))]
  const all = teams.map((name) => ({
    name,
    totals: clubTotals(batters.filter((p) => p.team === name), pitchers.filter((p) => p.team === name)),
  }))
  const own = all.find((club) => club.name === team)
  if (!own) return null
  const rank = (key: keyof Totals) => 1 + all.filter((club) =>
    LOWER_IS_BETTER.has(key) ? club.totals[key] < own.totals[key] : club.totals[key] > own.totals[key]).length
  return { totals: own.totals, rank, clubs: all.length }
}

const add = (record: Record_, won: boolean) => {
  if (won) record.wins += 1
  else record.losses += 1
}

/** How a club has done at home, away, in close games, within its division and month by month. */
export function clubSplits(games: JblGameJson[], team: string, divisionMates: string[]) {
  const blank = (): Record_ => ({ wins: 0, losses: 0 })
  const splits = { home: blank(), away: blank(), division: blank(), other: blank(), close: blank(), blowout: blank() }
  const months = new Map<string, Record_>()
  let streak = 0
  let best = 0
  const played = games
    .filter((g) => g.home === team || g.away === team)
    .sort((a, b) => a.date.localeCompare(b.date))

  for (const game of played) {
    const isHome = game.home === team
    const own = isHome ? game.finalScore.home : game.finalScore.away
    const opp = isHome ? game.finalScore.away : game.finalScore.home
    if (own === opp) continue
    const won = own > opp
    add(isHome ? splits.home : splits.away, won)
    add(divisionMates.includes(isHome ? game.away : game.home) ? splits.division : splits.other, won)
    if (Math.abs(own - opp) === 1) add(splits.close, won)
    if (Math.abs(own - opp) >= 5) add(splits.blowout, won)
    const month = game.date.slice(0, 7)
    if (!months.has(month)) months.set(month, blank())
    add(months.get(month)!, won)
    streak = won ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1
    best = Math.max(best, streak)
  }
  return { ...splits, months: [...months.entries()], streak, longestWinStreak: best }
}

export type Highlight = { label: string; value: string; note?: string }

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })

const runs = <T,>(log: T[], holds: (row: T) => boolean) => {
  let now = 0
  let best = 0
  for (const row of log) {
    now = holds(row) ? now + 1 : 0
    best = Math.max(best, now)
  }
  return { now, best }
}

const games_ = (n: number) => `${n} game${n === 1 ? "" : "s"}`

export function battingHighlights(games: JblGameJson[], team: string, name: string): Highlight[] {
  const log = battingRawGameLog(games, team, name)
  if (!log.length) return []
  const hitting = runs(log.filter((g) => g.ab > 0), (g) => g.h > 0)
  const best = log.reduce((top, g) => (g.h * 2 + g.rbi + g.hr * 2 > top.h * 2 + top.rbi + top.hr * 2 ? g : top))
  const recent = log.slice(-10)
  const ab = sum(recent, (g) => g.ab)
  return [
    { label: "Longest hit streak", value: games_(hitting.best), note: hitting.now > 1 ? `${hitting.now} and counting` : undefined },
    { label: "Multi-hit games", value: String(log.filter((g) => g.h >= 2).length) },
    { label: "Best game", value: `${best.h}-for-${best.ab}`, note: `${best.hr ? `${best.hr} HR, ` : ""}${best.rbi} RBI ${best.isHome ? "vs" : "at"} ${best.opp}, ${shortDate(best.date)}` },
    { label: `Last ${games_(recent.length)}`, value: ab ? `${sum(recent, (g) => g.h)}-for-${ab}` : "No at-bats", note: `${sum(recent, (g) => g.hr)} HR · ${sum(recent, (g) => g.rbi)} RBI` },
  ]
}

export function pitchingHighlights(games: JblGameJson[], team: string, name: string): Highlight[] {
  const log = pitchingRawGameLog(games, team, name)
  if (!log.length) return []
  const scoreless = runs(log, (g) => (g.r ?? g.er) === 0)
  const most = log.reduce((top, g) => (g.so > top.so ? g : top))
  const longest = log.reduce((top, g) => (g.ip > top.ip ? g : top))
  const recent = log.slice(-5)
  const ip = sum(recent, (g) => g.ip)
  return [
    { label: "Longest scoreless run", value: games_(scoreless.best), note: scoreless.now > 1 ? `${scoreless.now} and counting` : undefined },
    { label: "Most strikeouts", value: String(most.so), note: `${most.isHome ? "vs" : "at"} ${most.opp}, ${shortDate(most.date)}` },
    { label: "Longest outing", value: `${Math.floor(longest.ip + 0.01)}.${Math.round((longest.ip % 1) * 3) % 3} IP`, note: `${longest.isHome ? "vs" : "at"} ${longest.opp}, ${shortDate(longest.date)}` },
    { label: `Last ${games_(recent.length)}`, value: ip ? `${((sum(recent, (g) => g.er) * 9) / ip).toFixed(2)} ERA` : "—", note: `${sum(recent, (g) => g.so)} strikeouts` },
  ]
}

/** Who leads a club in each headline category. Rate titles need regular playing time. */
export function clubLeaders(batters: SimBatter[], pitchers: SimPitcher[], teamGames: number) {
  const top = <T,>(rows: T[], value: (r: T) => number, low = false) =>
    [...rows].sort((a, b) => (low ? value(a) - value(b) : value(b) - value(a)))[0]
  const regulars = batters.filter((p) => p.pa >= teamGames * 3.1)
  const workhorses = pitchers.filter((p) => p.ip >= teamGames)
  const hitter = regulars.length ? regulars : batters
  const arm = workhorses.length ? workhorses : pitchers
  const list = <T extends { name: string; team: string }>(label: string, player: T | undefined, value: (p: T) => string) =>
    player ? [{ label, name: player.name, team: player.team, value: value(player) }] : []
  const rate = (v: number) => v.toFixed(3).replace(/^0/, "")
  return [
    ...list("Batting average", top(hitter, (p) => p.avg), (p) => rate(p.avg)),
    ...list("Home runs", top(batters, (p) => p.hr), (p) => String(p.hr)),
    ...list("Runs batted in", top(batters, (p) => p.rbi), (p) => String(p.rbi)),
    ...list("OPS", top(hitter, (p) => p.ops), (p) => rate(p.ops)),
    ...list("Stolen bases", top(batters, (p) => p.sb), (p) => String(p.sb)),
    ...list("Earned run average", top(arm, (p) => p.era, true), (p) => p.era.toFixed(2)),
    ...list("Wins", top(pitchers, (p) => p.w), (p) => String(p.w)),
    ...list("Saves", top(pitchers, (p) => p.sv), (p) => String(p.sv)),
    ...list("Strikeouts per 9", top(arm, (p) => p.k9), (p) => p.k9.toFixed(1)),
  ]
}

/** Where a player stands in the league: rate stats among regulars, counting stats among everyone. */
export function playerRanks(batters: SimBatter[], pitchers: SimPitcher[], side: "batting" | "pitching", team: string, name: string) {
  const own = (p: { team: string; name: string }) => p.team === team && p.name === name
  // The extra-inning runner has a batting line but is not a player
  batters = batters.filter((p) => p.name !== "Automatic Runner")
  const season = Math.max(1, ...batters.map((p) => p.games))
  function entry<T extends { team: string; name: string }>(label: string, rows: T[], value: (p: T) => number, show: (v: number) => string, low = false) {
    const player = rows.find(own)
    if (!player) return []
    const mine = value(player)
    const rank = 1 + rows.filter((p) => (low ? value(p) < mine : value(p) > mine)).length
    return [{ label, value: show(mine), rank, of: rows.length }]
  }
  const rate = (v: number) => v.toFixed(3).replace(/^0/, "")
  const two = (v: number) => v.toFixed(2)
  if (side === "batting") {
    const regulars = batters.filter((p) => p.pa >= season * 3.1)
    return [
      ...entry("AVG", regulars, (p) => p.avg, rate),
      ...entry("OBP", regulars, (p) => p.obp, rate),
      ...entry("OPS", regulars, (p) => p.ops, rate),
      ...entry("HR", batters, (p) => p.hr, String),
      ...entry("RBI", batters, (p) => p.rbi, String),
      ...entry("SB", batters, (p) => p.sb, String),
    ]
  }
  const workhorses = pitchers.filter((p) => p.ip >= season)
  const role = pitchers.find(own)?.role
  return [
    ...entry("ERA", workhorses, (p) => p.era, two, true),
    ...entry("WHIP", workhorses, (p) => p.whip, two, true),
    ...entry("K/9", workhorses, (p) => p.k9, (v) => v.toFixed(1)),
    ...entry("W", pitchers, (p) => p.w, String),
    ...(role === "CL" || role === "SU" ? entry("SV", pitchers, (p) => p.sv, String) : []),
  ]
}

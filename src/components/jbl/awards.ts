// Player of the Game and Player of the Week, worked out from box scores.
// Relative .ts imports keep this file runnable by Node without a build step.
import { extraBaseHits } from "./analysis.ts"
import { formatInnings, toOuts } from "./innings.ts"
import type { JblGameJson } from "../../sim/jblJsonTypes"

export type Performance = {
  player: string
  team: string
  pitcher: boolean
  /** "3-for-4, 2 HR, 5 RBI" or "7.0 IP, 0 ER, 9 K" */
  line: string
}

export type GameAward = Performance & { gameId: string; date: string; home: string; opponent: string; score: string }

export type WeekAward = {
  /** The last day the club played that week. */
  date: string
  from: string
  batter?: Performance & { games: number }
  pitcher?: Performance & { games: number }
}

export type Awards = { games: GameAward[]; weeks: WeekAward[] }

type Batting = { games: number; ab: number; h: number; hr: number; rbi: number; bb: number; sb: number; points: number }
type Pitching = { games: number; outs: number; er: number; so: number; wins: number; saves: number; points: number }

const plural = (n: number, word: string) => (n ? `${n} ${word}` : null)

const battingLine = (b: Batting) =>
  [`${b.h}-for-${b.ab}`, plural(b.hr, "HR"), plural(b.rbi, "RBI"), plural(b.sb, "SB")].filter(Boolean).join(", ")

const pitchingLine = (p: Pitching) =>
  [`${formatInnings(p.outs / 3)} IP`, `${p.er} ER`, `${p.so} K`, p.games > 1 ? plural(p.wins, p.wins === 1 ? "win" : "wins") : null,
    p.games > 1 ? plural(p.saves, p.saves === 1 ? "save" : "saves") : null].filter(Boolean).join(", ")

/** Every player's batting and pitching in one game, each with a score for how much it mattered. */
function performances(game: JblGameJson) {
  const batting = new Map<string, Batting & { player: string; team: string }>()
  for (const row of game.boxScore.batters) {
    if (row.name === "Automatic Runner") continue
    const { doubles, triples } = extraBaseHits(game, row.team, row.name)
    const sb = row.sb ?? game.events.filter((e) => e.type === "stolen_base" && e.success && e.runner === row.name).length
    const bases = row.h + doubles + triples * 2 + row.hr * 3
    batting.set(`${row.team}:${row.name}`, {
      player: row.name, team: row.team, games: 1, ab: row.ab, h: row.h, hr: row.hr, rbi: row.rbi, bb: row.bb, sb,
      points: bases + row.rbi * 1.5 + (row.runs ?? row.r ?? 0) + row.bb * 0.7 + sb * 0.7,
    })
  }
  const pitching = new Map<string, Pitching & { player: string; team: string }>()
  for (const row of game.boxScore.pitchers) {
    const outs = toOuts(row.ip)
    const win = game.winPitcher === row.name ? 1 : 0
    pitching.set(`${row.team}:${row.name}`, {
      player: row.name, team: row.team, games: 1, outs, er: row.er, so: row.so, wins: win, saves: row.saves,
      points: outs * 0.5 + row.so * 0.5 - row.er * 2 - (row.h + row.bb) * 0.5 + win * 3 + row.saves * 2.5,
    })
  }
  return { batting, pitching }
}

function addUp<T extends { points: number }>(into: Map<string, T>, from: Map<string, T>) {
  for (const [key, row] of from) {
    const total = into.get(key)
    if (!total) into.set(key, { ...row })
    else for (const [field, value] of Object.entries(row)) {
      if (typeof value === "number") (total as Record<string, unknown>)[field] = ((total as Record<string, unknown>)[field] as number) + value
    }
  }
}

const best = <T extends { points: number }>(rows: Iterable<T>) =>
  [...rows].reduce<T | undefined>((top, row) => (!top || row.points > top.points ? row : top), undefined)

const monday = (date: string) => {
  const day = new Date(`${date}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

/**
 * `games` are the finished ones. `unfinished` holds the dates still to be played,
 * so a week is only awarded once it is over.
 */
export function buildAwards(games: JblGameJson[], unfinished: string[] = []): Awards {
  const open = new Set(unfinished.map(monday))
  const awards: Awards = { games: [], weeks: [] }
  const weeks = new Map<string, { date: string; batting: ReturnType<typeof performances>["batting"]; pitching: ReturnType<typeof performances>["pitching"] }>()

  for (const game of [...games].sort((a, b) => a.date.localeCompare(b.date) || a.gameId.localeCompare(b.gameId))) {
    const { batting, pitching } = performances(game)
    const start = monday(game.date)
    let week = weeks.get(start)
    if (!week) weeks.set(start, week = { date: game.date, batting: new Map(), pitching: new Map() })
    week.date = game.date
    addUp(week.batting, batting)
    addUp(week.pitching, pitching)

    // The Player of the Game comes from the winning side
    const { away, home } = game.finalScore
    if (away === home) continue
    const winner = away > home ? game.away : game.home
    const bat = best([...batting.values()].filter((p) => p.team === winner))
    const arm = best([...pitching.values()].filter((p) => p.team === winner))
    const pitcher = Boolean(arm && (!bat || arm.points > bat.points))
    const star = pitcher ? arm : bat
    if (!star) continue
    awards.games.push({
      gameId: game.gameId, date: game.date, home: game.home, player: star.player, team: star.team, pitcher,
      line: pitcher ? pitchingLine(arm!) : battingLine(bat!),
      opponent: winner === game.away ? game.home : game.away,
      score: `${Math.max(away, home)}-${Math.min(away, home)}`,
    })
  }

  for (const [from, week] of weeks) {
    if (open.has(from)) continue
    const bat = best(week.batting.values())
    const arm = best(week.pitching.values())
    awards.weeks.push({
      date: week.date,
      from,
      batter: bat && { player: bat.player, team: bat.team, pitcher: false, games: bat.games, line: battingLine(bat) },
      pitcher: arm && { player: arm.player, team: arm.team, pitcher: true, games: arm.games, line: pitchingLine(arm) },
    })
  }
  return awards
}

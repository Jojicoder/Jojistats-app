// Percentiles, splits and extra-base hits computed from play-by-play events.
// Callers pass the revealed games only, so nothing here can spoil a result.
import type { JblGameJson, JblPlayEvent } from "../../sim/jblJsonTypes"
import type { PlayerSplits } from "../../api/mlb"

export type Side = "batting" | "pitching"

// Rulebook zone in the sim's px / pz feet
const inZone = (px: number, pz: number) => Math.abs(px) <= 0.83 && pz >= 1.5 && pz <= 3.5

// Statcast's barrel window: 26–30° at 98 mph, widening with exit velocity
const isBarrel = (ev: number, la: number) =>
  ev >= 98 && la >= Math.max(8, 26 - (ev - 98)) && la <= Math.min(50, 30 + (ev - 98) * (20 / 18))

const HIT_BASES: Record<string, number> = {
  "hits a single": 1, "beats out a bunt single": 1, "hits a double": 2, "hits a triple": 3, "hits a home run": 4,
}
const isSacBunt = (result: string) => result.includes("sacrifice bunt") || result.includes("squeeze")
// The box score does not count these as at-bats either
const isSacFly = (play: JblPlayEvent) => play.result === "flies out" && play.runsScored.length > 0

const playerKey = (game: JblGameJson, half: "top" | "bottom", side: Side, batter: string, pitcher: string) => {
  const battingTeam = half === "top" ? game.away : game.home
  const fieldingTeam = half === "top" ? game.home : game.away
  return side === "batting" ? `${battingTeam}:${batter}` : `${fieldingTeam}:${pitcher}`
}

type Totals = {
  pa: number; k: number; bb: number
  bip: number; ev: number; maxEv: number; hard: number; barrel: number
  swings: number; whiffs: number; outside: number; chases: number
  fastballs: number; velo: number
}
const emptyTotals = (): Totals => ({
  pa: 0, k: 0, bb: 0, bip: 0, ev: 0, maxEv: 0, hard: 0, barrel: 0,
  swings: 0, whiffs: 0, outside: 0, chases: 0, fastballs: 0, velo: 0,
})

type League = { totals: Map<string, Totals>; teamGames: Map<string, number> }
const cache = new WeakMap<JblGameJson[], Partial<Record<Side, League>>>()

function leagueTotals(games: JblGameJson[], side: Side): League {
  const cached = cache.get(games) ?? {}
  cache.set(games, cached)
  if (cached[side]) return cached[side]

  const totals = new Map<string, Totals>()
  const teamGames = new Map<string, number>()
  const rowFor = (key: string) => {
    let row = totals.get(key)
    if (!row) totals.set(key, (row = emptyTotals()))
    return row
  }

  for (const game of games) {
    for (const team of [game.away, game.home]) teamGames.set(team, (teamGames.get(team) ?? 0) + 1)
    for (const event of game.events) {
      if (event.type === "pitch") {
        const row = rowFor(playerKey(game, event.half, side, event.batter, event.pitcher))
        const swing = event.outcome === "swinging strike" || event.outcome === "foul" || event.outcome === "in play"
        if (swing) row.swings += 1
        if (event.outcome === "swinging strike") row.whiffs += 1
        if (event.px != null && event.pz != null && !inZone(event.px, event.pz)) {
          row.outside += 1
          if (swing) row.chases += 1
        }
        if (event.pitchType === "fastball" && event.velo != null) {
          row.fastballs += 1
          row.velo += event.velo
        }
      } else if (event.type === "play") {
        const row = rowFor(playerKey(game, event.half, side, event.batter, event.pitcher))
        row.pa += 1
        if (event.result === "strikes out") row.k += 1
        if (event.result === "walks") row.bb += 1
        if (event.hit) {
          const { ev, la } = event.hit
          row.bip += 1
          row.ev += ev
          row.maxEv = Math.max(row.maxEv, ev)
          if (ev >= 95) row.hard += 1
          if (isBarrel(ev, la)) row.barrel += 1
        }
      }
    }
  }
  return (cached[side] = { totals, teamGames })
}

type Metric = {
  key: string
  label: string
  value: (t: Totals) => number | null
  lowerIsBetter?: boolean
}

const ratio = (n: number, d: number) => (d > 0 ? n / d : null)

const QUALITY: Metric[] = [
  { key: "brl", label: "Barrel %", value: (t) => ratio(t.barrel, t.bip) },
  { key: "hard", label: "Hard-Hit %", value: (t) => ratio(t.hard, t.bip) },
]

const METRICS: Record<Side, Metric[]> = {
  batting: [
    { key: "ev", label: "Exit Velocity", value: (t) => ratio(t.ev, t.bip) },
    { key: "maxEv", label: "Max Exit Velocity", value: (t) => (t.bip ? t.maxEv : null) },
    ...QUALITY,
    { key: "chase", label: "Chase %", value: (t) => ratio(t.chases, t.outside), lowerIsBetter: true },
    { key: "whiff", label: "Whiff %", value: (t) => ratio(t.whiffs, t.swings), lowerIsBetter: true },
    { key: "k", label: "K %", value: (t) => ratio(t.k, t.pa), lowerIsBetter: true },
    { key: "bb", label: "BB %", value: (t) => ratio(t.bb, t.pa) },
  ],
  pitching: [
    { key: "velo", label: "Fastball Velocity", value: (t) => ratio(t.velo, t.fastballs) },
    { key: "ev", label: "Exit Velocity Against", value: (t) => ratio(t.ev, t.bip), lowerIsBetter: true },
    ...QUALITY.map((metric) => ({ ...metric, lowerIsBetter: true })),
    { key: "chase", label: "Chase %", value: (t) => ratio(t.chases, t.outside) },
    { key: "whiff", label: "Whiff %", value: (t) => ratio(t.whiffs, t.swings) },
    { key: "k", label: "K %", value: (t) => ratio(t.k, t.pa) },
    { key: "bb", label: "BB %", value: (t) => ratio(t.bb, t.pa), lowerIsBetter: true },
  ],
}

// Baseball Savant's qualifying bar: plate appearances (or batters faced) per team game
const MIN_PA_PER_GAME: Record<Side, number> = { batting: 2.1, pitching: 1.25 }

/** Rank among qualified players, 0–100 with 100 best. */
export function jblPercentiles(games: JblGameJson[], side: Side, team: string, name: string) {
  const { totals, teamGames } = leagueTotals(games, side)
  const minimum = (key: string) =>
    Math.ceil(MIN_PA_PER_GAME[side] * (teamGames.get(key.slice(0, key.indexOf(":"))) ?? 0))
  const key = `${team}:${name}`
  const player = totals.get(key)
  const required = minimum(key)
  if (!player || player.pa < required) return { pa: player?.pa ?? 0, required, metrics: [] }

  const pool = [...totals].filter(([k, t]) => t.pa >= minimum(k)).map(([, t]) => t)
  const metrics = METRICS[side].flatMap((metric) => {
    const own = metric.value(player)
    if (own == null) return []
    let worse = 0, tied = 0, count = 0
    for (const other of pool) {
      const value = metric.value(other)
      if (value == null) continue
      count += 1
      if (value === own) tied += 1
      else if (metric.lowerIsBetter ? value > own : value < own) worse += 1
    }
    // the player is in the pool, so their own tie is left out
    const rank = count > 1 ? (worse + (tied - 1) / 2) / (count - 1) : 0.5
    return [{ key: metric.key, label: metric.label, value: Math.round(rank * 100) }]
  })
  return { pa: player.pa, required, metrics }
}

export function jblSplits(games: JblGameJson[], side: Side, team: string, name: string): PlayerSplits {
  const empty = () => ({ pa: 0, ab: 0, h: 0, tb: 0, bb: 0, sf: 0, so: 0, hr: 0 })
  const rows = { vr: empty(), vl: empty(), h: empty(), a: empty(), risp: empty() }
  const key = `${team}:${name}`

  for (const game of games) {
    if (game.away !== team && game.home !== team) continue
    // Hands come from the last pitch of the plate appearance (switch hitters change sides)
    let batHand: string | undefined, pitchHand: string | undefined
    for (const event of game.events) {
      if (event.type === "pitch") {
        batHand = event.batHand
        pitchHand = event.pitchHand
        continue
      }
      if (event.type !== "play" || playerKey(game, event.half, side, event.batter, event.pitcher) !== key) continue

      const opposing = side === "batting" ? pitchHand : batHand
      const groups = [
        opposing === "R" ? rows.vr : opposing === "L" ? rows.vl : null,
        game.home === team ? rows.h : rows.a,
        event.basesBefore.second || event.basesBefore.third ? rows.risp : null,
      ]
      const bases = HIT_BASES[event.result] ?? 0
      const walk = event.result === "walks"
      const sacFly = isSacFly(event)
      for (const row of groups) {
        if (!row) continue
        row.pa += 1
        if (walk) row.bb += 1
        else if (sacFly) row.sf += 1
        else if (!isSacBunt(event.result)) row.ab += 1
        if (bases) {
          row.h += 1
          row.tb += bases
          if (bases === 4) row.hr += 1
        }
        if (event.result === "strikes out") row.so += 1
      }
    }
  }

  const format = (value: number) => value.toFixed(3).replace(/^0/, "")
  return Object.fromEntries(
    Object.entries(rows).flatMap(([code, row]) => {
      if (!row.pa) return []
      const obpBase = row.ab + row.bb + row.sf
      const obp = obpBase ? (row.h + row.bb) / obpBase : 0
      const slg = row.ab ? row.tb / row.ab : 0
      return [[code, {
        plateAppearances: row.pa, battersFaced: row.pa, atBats: row.ab,
        avg: format(row.ab ? row.h / row.ab : 0), ops: format(obp + slg),
        homeRuns: row.hr, baseOnBalls: row.bb, strikeOuts: row.so,
      }]]
    })
  )
}

/** Doubles and triples, which the exported box score lacks. */
export function extraBaseHits(game: JblGameJson, team: string, name: string) {
  let doubles = 0, triples = 0
  for (const event of game.events) {
    if (event.type !== "play" || event.batter !== name) continue
    if ((event.half === "top" ? game.away : game.home) !== team) continue
    if (event.result === "hits a double") doubles += 1
    if (event.result === "hits a triple") triples += 1
  }
  return { doubles, triples }
}

export type PitchTypeRow = {
  type: string
  pitches: number
  usage: number
  velo: number | null
  whiff: number | null
  atBats: number
  avg: number | null
  slg: number | null
}

/** Results by pitch type. A plate appearance counts for the type of its last pitch. */
export function jblPitchTypes(games: JblGameJson[], side: Side, team: string, name: string): PitchTypeRow[] {
  const rows = new Map<string, { pitches: number; velo: number; timed: number; swings: number; whiffs: number; ab: number; h: number; tb: number }>()
  const rowFor = (type: string) => {
    let row = rows.get(type)
    if (!row) rows.set(type, (row = { pitches: 0, velo: 0, timed: 0, swings: 0, whiffs: 0, ab: 0, h: 0, tb: 0 }))
    return row
  }
  const key = `${team}:${name}`
  let total = 0

  for (const game of games) {
    if (game.away !== team && game.home !== team) continue
    let lastType: string | null = null
    for (const event of game.events) {
      if (event.type !== "pitch" && event.type !== "play") continue
      const own = playerKey(game, event.half, side, event.batter, event.pitcher) === key
      if (event.type === "pitch") {
        lastType = event.pitchType
        if (!own) continue
        const row = rowFor(event.pitchType)
        total += 1
        row.pitches += 1
        if (event.velo != null) {
          row.velo += event.velo
          row.timed += 1
        }
        if (event.outcome === "swinging strike" || event.outcome === "foul" || event.outcome === "in play") row.swings += 1
        if (event.outcome === "swinging strike") row.whiffs += 1
      } else {
        if (own && lastType && event.result !== "walks" && !isSacFly(event) && !isSacBunt(event.result)) {
          const row = rowFor(lastType)
          const bases = HIT_BASES[event.result] ?? 0
          row.ab += 1
          if (bases) row.h += 1
          row.tb += bases
        }
        lastType = null
      }
    }
  }

  return [...rows]
    .map(([type, row]) => ({
      type,
      pitches: row.pitches,
      usage: total ? row.pitches / total : 0,
      velo: ratio(row.velo, row.timed),
      whiff: ratio(row.whiffs, row.swings),
      atBats: row.ab,
      avg: ratio(row.h, row.ab),
      slg: ratio(row.tb, row.ab),
    }))
    .sort((a, b) => b.pitches - a.pitches)
}

export type BattedBall = { x: number; y: number; bases: number }

/** Where balls landed, in feet from home plate (y toward center field). */
export function jblSprayChart(games: JblGameJson[], side: Side, team: string, name: string): BattedBall[] {
  const key = `${team}:${name}`
  return games
    .filter((game) => game.away === team || game.home === team)
    .flatMap((game) =>
      game.events.flatMap((event) => {
        if (event.type !== "play" || !event.hit?.landing) return []
        if (playerKey(game, event.half, side, event.batter, event.pitcher) !== key) return []
        return [{ ...event.hit.landing, bases: HIT_BASES[event.result] ?? 0 }]
      })
    )
}

export type ZoneCell = { pitches: number; swings: number; whiffs: number; atBats: number; hits: number }

// Columns and rows of the 3×3 zone, plus one ring outside it
const gridIndex = (value: number, low: number, high: number) =>
  value < low ? 0 : value > high ? 4 : 1 + Math.min(2, Math.floor(((value - low) / (high - low)) * 3))

/** 5×5 grid from the catcher's view, top row first. */
export function jblZoneGrid(games: JblGameJson[], side: Side, team: string, name: string): ZoneCell[][] {
  const grid: ZoneCell[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => ({ pitches: 0, swings: 0, whiffs: 0, atBats: 0, hits: 0 }))
  )
  const key = `${team}:${name}`

  for (const game of games) {
    if (game.away !== team && game.home !== team) continue
    let last: ZoneCell | null = null
    for (const event of game.events) {
      if (event.type === "pitch") {
        last = null
        if (event.px == null || event.pz == null) continue
        if (playerKey(game, event.half, side, event.batter, event.pitcher) !== key) continue
        const cell = grid[4 - gridIndex(event.pz, 1.5, 3.5)][gridIndex(event.px, -0.83, 0.83)]
        last = cell
        cell.pitches += 1
        if (event.outcome === "swinging strike" || event.outcome === "foul" || event.outcome === "in play") cell.swings += 1
        if (event.outcome === "swinging strike") cell.whiffs += 1
      } else if (event.type === "play") {
        if (last && event.result !== "walks" && !isSacFly(event) && !isSacBunt(event.result)) {
          last.atBats += 1
          if (HIT_BASES[event.result]) last.hits += 1
        }
        last = null
      }
    }
  }
  return grid
}

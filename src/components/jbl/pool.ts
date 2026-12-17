// League-wide numbers, built ahead of time by scripts/build-jbl-pool.ts so a
// team page only has to download that team's games.
// Relative .ts imports keep this file runnable by Node without a build step.
import { leagueTotals, type League, type Side } from "./analysis.ts"
import { battingFromGames, pitchingFromGames } from "./stats.ts"
import type { JblGameJson } from "../../sim/jblJsonTypes"
import type { SimBatter, SimPitcher } from "./types"

// Raise when a calculation changes, so stale files are ignored
export const POOL_VERSION = 1

export type PoolSnapshot = {
  through: string
  batters: SimBatter[]
  pitchers: SimPitcher[]
  league: Record<Side, League>
}
/** Newest snapshot first. The older one serves until the latest day's games are revealed. */
export type Pool = { version: number; snapshots: PoolSnapshot[] }

export function poolSnapshot(games: JblGameJson[]): PoolSnapshot {
  return {
    through: games.reduce((latest, game) => (game.date > latest ? game.date : latest), ""),
    batters: battingFromGames(games),
    pitchers: pitchingFromGames(games),
    league: { batting: leagueTotals(games, "batting"), pitching: leagueTotals(games, "pitching") },
  }
}

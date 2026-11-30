import type { GameRow, PlayerRow } from "../api/supabase-api"
import type { SavedBattingGameEntry, SavedPitchingGameEntry } from "../types"
import { calcBattingMetrics, calcPitchingMetrics, fmtDecimal, fmtRate } from "./metrics"

export const MIN_AWARD_AB = 5
export const MIN_AWARD_OUTS = 9 // 3.0 IP

type ScoredGame = GameRow & { team_score: number; opponent_score: number }

const hasScore = (game: GameRow): game is ScoredGame =>
  game.team_score != null && game.opponent_score != null

export function summarizeSeason(games: GameRow[]) {
  const ordered = [...games].sort(
    (a, b) => a.game_date.localeCompare(b.game_date) || a.match_number - b.match_number
  )

  let wins = 0
  let losses = 0
  let streak = 0
  let longestWinStreak = 0
  for (const game of ordered) {
    if (game.result === "W") wins++
    if (game.result === "L") losses++
    // A loss, tie or unrecorded result ends the streak
    streak = game.result === "W" ? streak + 1 : 0
    longestWinStreak = Math.max(longestWinStreak, streak)
  }

  const scored = ordered.filter(hasScore)
  const runsFor = scored.reduce((sum, g) => sum + g.team_score, 0)
  const runsAgainst = scored.reduce((sum, g) => sum + g.opponent_score, 0)

  // Largest winning margin; ties go to the higher score, then the earlier game
  const bestGame = scored
    .filter((g) => g.result === "W")
    .sort((a, b) =>
      (b.team_score - b.opponent_score) - (a.team_score - a.opponent_score) || b.team_score - a.team_score
    )[0] ?? null

  return {
    winPct: wins + losses > 0 ? wins / (wins + losses) : null,
    scoredGames: scored.length,
    runsFor,
    runsAgainst,
    runDiff: runsFor - runsAgainst,
    longestWinStreak,
    bestGame,
  }
}

export type Award = {
  title: string
  requirement?: string
  value: string
  winners: PlayerRow[]
}

type Candidate = { player: PlayerRow; score: number }

/** Everyone whose displayed value matches the best one shares the award. */
function pickAward(
  title: string,
  candidates: Candidate[],
  format: (score: number) => string,
  { lowerIsBetter = false, requirement }: { lowerIsBetter?: boolean; requirement?: string } = {}
): Award {
  const sorted = [...candidates].sort((a, b) => (lowerIsBetter ? a.score - b.score : b.score - a.score))
  const value = sorted.length > 0 ? format(sorted[0].score) : "—"
  return {
    title,
    requirement,
    value,
    winners: sorted.filter((c) => format(c.score) === value).map((c) => c.player),
  }
}

export function buildAwards(
  players: PlayerRow[],
  battingByPlayer: Record<string, SavedBattingGameEntry[]>,
  pitchingByPlayer: Record<string, SavedPitchingGameEntry[]>
): Award[] {
  const batters = players.map((player) => ({
    player,
    m: calcBattingMetrics(battingByPlayer[String(player.id)] ?? []),
  }))
  const pitchers = players.map((player) => ({
    player,
    m: calcPitchingMetrics(pitchingByPlayer[String(player.id)] ?? []),
  }))

  // Counting awards are not given for zero
  const most = <T extends { player: PlayerRow }>(title: string, rows: T[], get: (row: T) => number) =>
    pickAward(
      title,
      rows.map((row) => ({ player: row.player, score: get(row) })).filter((c) => c.score > 0),
      String
    )

  return [
    pickAward(
      "Batting Champion",
      batters.filter((b) => b.m.ab >= MIN_AWARD_AB).map((b) => ({ player: b.player, score: b.m.avg })),
      fmtRate,
      { requirement: `AVG · ${MIN_AWARD_AB}+ AB` }
    ),
    most("Home Run Leader", batters, (b) => b.m.hr),
    most("RBI Leader", batters, (b) => b.m.rbi),
    most("Hits Leader", batters, (b) => b.m.h),
    most("Stolen Base Leader", batters, (b) => b.m.sb),
    pickAward(
      "Best ERA",
      pitchers.filter((p) => p.m.outs >= MIN_AWARD_OUTS).map((p) => ({ player: p.player, score: p.m.era })),
      fmtDecimal,
      { lowerIsBetter: true, requirement: `ERA · ${MIN_AWARD_OUTS / 3}.0+ IP` }
    ),
    most("Strikeout Leader", pitchers, (p) => p.m.so),
  ]
}

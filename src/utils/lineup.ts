import type { LeagueConfig, LineupScoreWeights } from "../config/leagueConfig"
import type { Player } from "../types"
import type { calcBattingMetrics } from "./metrics"

export type BattingSummary = {
  player: Player
  metrics: ReturnType<typeof calcBattingMetrics>
}

export type LineupStyle = "balanced" | "obp" | "power" | "contact"

function scoreWeights(values: Record<keyof LineupScoreWeights, number>, weights: LineupScoreWeights) {
  return Object.entries(weights).reduce(
    (total, [key, weight]) => total + values[key as keyof LineupScoreWeights] * (weight ?? 0),
    0
  )
}

function scoreLineupSlot(summary: BattingSummary, slotIndex: number, style: LineupStyle, config: LeagueConfig) {
  const { metrics } = summary
  const sample = Math.min(metrics.pa / config.manager.minimumRatePa, 1)
  const values = {
    avg: metrics.avg * sample,
    obp: metrics.obp * sample,
    ops: metrics.ops * sample,
    contact: (metrics.ab > 0 ? Math.max(1 - metrics.so / metrics.ab, 0) : 0) * sample,
    hrRate: (metrics.pa > 0 ? metrics.hr / metrics.pa : 0) * sample,
    rbiRate: (metrics.pa > 0 ? metrics.rbi / metrics.pa : 0) * sample,
    hitRate: (metrics.pa > 0 ? metrics.h / metrics.pa : 0) * sample,
  }
  const slotScore = scoreWeights(values, config.manager.lineupSlots[slotIndex] ?? config.manager.lineupSlots[config.manager.lineupSlots.length - 1] ?? {})
  const styleBoost = scoreWeights(values, config.manager.lineupStyleBoosts[style])
  return slotScore + styleBoost + metrics.pa / 10000
}

export function sortLineup(summaries: BattingSummary[], style: LineupStyle, config: LeagueConfig) {
  const active = summaries.filter((s) => s.metrics.pa > 0)
  const remaining = [...(active.length > 0 ? active : summaries)]
  const lineup: BattingSummary[] = []
  for (let slotIndex = 0; slotIndex < 9 && remaining.length > 0; slotIndex++) {
    let bestIndex = 0, bestScore = Number.NEGATIVE_INFINITY
    remaining.forEach((s, i) => {
      const score = scoreLineupSlot(s, slotIndex, style, config)
      if (score > bestScore) { bestScore = score; bestIndex = i }
    })
    const [selected] = remaining.splice(bestIndex, 1)
    lineup.push(selected)
  }
  return lineup
}

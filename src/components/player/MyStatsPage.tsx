import { PlayerStatsPanel, PlayerStatCard } from "./PlayerStatsPanel"
import type {
  DisplayStat,
  LeagueKey,
  Player,
  SavedBattingGameEntry,
  SavedPitchingGameEntry,
} from "../../types"
import { useMemo, useState } from "react"
import { calcBattingMetrics, fmtRate } from "../../utils/metrics"
import { getStatColor } from "../mlb/playerStats"
import SavedEntriesList from "../record/SavedEntriesList"
import PerformanceTrendCard from "./PerformanceTrendCard"
import { useResetOnChange } from "../../hooks/useResetOnChange"

type MyStatsPageProps = {
  activePlayer: Player
  calculatedStats: DisplayStat[]
  savedEntries: SavedBattingGameEntry[]
  pitchingEntries?: SavedPitchingGameEntry[]
  teamSavedEntries: SavedBattingGameEntry[]
  seasonYear: number
  league?: LeagueKey | null
  mode?: "batting" | "pitching"
  onModeChange?: (mode: "batting" | "pitching") => void
}

const statDescriptions: Record<string, string> = {
  AVG: "Batting Average",
  OBP: "On-base Percentage",
  OPS: "On-base Plus Slugging",
  "BB/K": "Walks / Strikeouts",
  HR: "Home Runs",
  RBI: "Runs Batted In",
  SB: "Stolen Bases",
  CS: "Caught Stealing",
  "SB%": "Stolen Base Percentage",
  HBP: "Hit By Pitch",
}

function getStatCardStyle(playerValue: number, teamValue: number, hasMinimumSample: boolean) {
  const map: Record<string, { bg: string; label: string; value: string }> = {
    emerald: { bg: "bg-emerald-50",  label: "text-emerald-700", value: "text-emerald-900" },
    green:   { bg: "bg-green-50",    label: "text-green-700",   value: "text-green-900"   },
    neutral: { bg: "bg-[#f7f8f3]",   label: "text-gray-400",    value: "text-green-950"   },
    rose:    { bg: "bg-rose-50",      label: "text-rose-600",    value: "text-rose-900"    },
    red:     { bg: "bg-red-50",       label: "text-red-600",     value: "text-red-900"     },
  }

  if (!hasMinimumSample || !Number.isFinite(playerValue) || teamValue <= 0) return map.neutral
  const ratio = playerValue / teamValue
  if (ratio >= 1.25) return map.emerald
  if (ratio >= 1.08) return map.green
  if (ratio < 0.7) return map.red
  if (ratio < 0.85) return map.rose
  return map.neutral
}

function formatRatio(value: number) { return value.toFixed(2) }

function buildBattingStats(entry: SavedBattingGameEntry): DisplayStat[] {
  const { statLine } = entry
  const singles = Math.max(statLine.H - statLine.doubles - statLine.triples - statLine.HR, 0)
  const totalBases = singles + statLine.doubles * 2 + statLine.triples * 3 + statLine.HR * 4
  const hbp = statLine.HBP ?? 0
  const sf = statLine.SF ?? 0
  const obpDenominator = statLine.AB + statLine.BB + hbp + sf
  const avg = statLine.AB > 0 ? statLine.H / statLine.AB : 0
  const obp = obpDenominator > 0 ? (statLine.H + statLine.BB + hbp) / obpDenominator : 0
  const slg = statLine.AB > 0 ? totalBases / statLine.AB : 0
  const bbPerK = statLine.SO > 0 ? formatRatio(statLine.BB / statLine.SO) : "--"
  const stealAttempts = (statLine.SB ?? 0) + (statLine.CS ?? 0)
  const sbPct = stealAttempts > 0 ? fmtRate((statLine.SB ?? 0) / stealAttempts) : "--"
  return [
    { label: "AVG",  value: fmtRate(avg) },
    { label: "OBP",  value: fmtRate(obp) },
    { label: "OPS",  value: fmtRate(obp + slg) },
    { label: "BB/K", value: bbPerK },
    { label: "HR",   value: String(statLine.HR) },
    { label: "RBI",  value: String(statLine.RBI) },
    { label: "HBP",  value: String(hbp) },
    { label: "SB",   value: String(statLine.SB ?? 0) },
    { label: "CS",   value: String(statLine.CS ?? 0) },
    { label: "SB%",  value: sbPct },
  ]
}

export default function MyStatsPage({
  activePlayer,
  calculatedStats,
  savedEntries,
  teamSavedEntries,
  seasonYear,
  league,
  mode = "batting",
  onModeChange,
}: MyStatsPageProps) {
  const [selectedEntry, setSelectedEntry] = useState<SavedBattingGameEntry | null>(null)

  useResetOnChange([activePlayer.id], () => setSelectedEntry(null))

  const displayedStats = useMemo(
    () => (selectedEntry ? buildBattingStats(selectedEntry) : calculatedStats),
    [calculatedStats, selectedEntry]
  )

  const displayedEntries = useMemo(
    () => (selectedEntry ? [selectedEntry] : savedEntries),
    [savedEntries, selectedEntry]
  )
  const playerMetrics = useMemo(() => calcBattingMetrics(displayedEntries), [displayedEntries])
  const teamMetrics = useMemo(() => calcBattingMetrics(teamSavedEntries), [teamSavedEntries])
  const teamGames = Math.max(teamMetrics.games, 1)
  const playerGames = Math.max(playerMetrics.games, 1)
  const statComparisons: Record<string, { player: number; team: number; teamLabel: string }> = {
    AVG: { player: playerMetrics.avg, team: teamMetrics.avg, teamLabel: fmtRate(teamMetrics.avg) },
    OBP: { player: playerMetrics.obp, team: teamMetrics.obp, teamLabel: fmtRate(teamMetrics.obp) },
    OPS: { player: playerMetrics.ops, team: teamMetrics.ops, teamLabel: fmtRate(teamMetrics.ops) },
    "BB/K": {
      player: playerMetrics.so > 0 ? playerMetrics.bb / playerMetrics.so : Number.NaN,
      team: teamMetrics.so > 0 ? teamMetrics.bb / teamMetrics.so : 0,
      teamLabel: teamMetrics.so > 0 ? formatRatio(teamMetrics.bb / teamMetrics.so) : "--",
    },
    HR: {
      player: playerMetrics.hr / playerGames,
      team: teamMetrics.hr / teamGames,
      teamLabel: `${(teamMetrics.hr / teamGames).toFixed(2)}/G`,
    },
    RBI: {
      player: playerMetrics.rbi / playerGames,
      team: teamMetrics.rbi / teamGames,
      teamLabel: `${(teamMetrics.rbi / teamGames).toFixed(2)}/G`,
    },
    SB: {
      player: playerMetrics.sb / playerGames,
      team: teamMetrics.sb / teamGames,
      teamLabel: `${(teamMetrics.sb / teamGames).toFixed(2)}/G`,
    },
  }
  const hasMinimumSample = playerMetrics.pa >= 5

  return (
    <div className="min-w-0 space-y-3">
      <PlayerStatsPanel
        player={activePlayer}
        mode={mode}
        onModeChange={onModeChange}
        selectedEntry={selectedEntry}
        onClear={() => setSelectedEntry(null)}
        summary={[["Games", playerMetrics.games], ["PA", playerMetrics.pa], ["AB", playerMetrics.ab], ["Hits", playerMetrics.h]]}
      >
        {displayedStats.map((stat) => {
          const comparison = statComparisons[stat.label]
          const noColor = stat.label === "SB" || stat.label === "CS"
          const usesLeagueStandard = Boolean(
            !noColor && league && ["AVG", "OBP", "OPS", "BB/K", "HR"].includes(stat.label)
          )
          const leagueStyle = usesLeagueStandard
            ? (() => { const c = getStatColor(stat.label, stat.value, league); return { bg: c.bg, label: c.lbl, value: c.val } })()
            : null
          const style = leagueStyle ?? ((!noColor && comparison)
            ? getStatCardStyle(comparison.player, comparison.team, hasMinimumSample)
            : getStatCardStyle(0, 0, false))
          return (
            <PlayerStatCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              description={statDescriptions[stat.label]}
              colors={style}
              team={!leagueStyle ? comparison?.teamLabel : undefined}
            />
          )
        })}
      </PlayerStatsPanel>

      <PerformanceTrendCard
        playerEntries={displayedEntries}
        teamEntries={teamSavedEntries}
        seasonYear={seasonYear}
      />

      <SavedEntriesList
        savedEntries={savedEntries.slice().reverse()}
        title="All Saved Games"
        emptyMessage="No games recorded yet."
        onSelect={setSelectedEntry}
      />
    </div>
  )
}

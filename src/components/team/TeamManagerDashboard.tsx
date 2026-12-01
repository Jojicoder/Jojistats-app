import { useMemo, useState } from "react"
import type { Player, SavedBattingGameEntry, SavedPitchingGameEntry, Team } from "../../types"
import { getLeagueConfig } from "../../config/leagueConfig"
import { calcBattingMetrics, calcPitchingMetrics, fmtDecimal, fmtIp, fmtRate, fmtStealPct } from "../../utils/metrics"
import { getPositionGroup } from "../../utils/positions"
import SummaryCard from "../ui/SummaryCard"
import ManagerBattingSection, { sortLineup } from "./ManagerBattingSection"
import ManagerPitchingSection from "./ManagerPitchingSection"

type ManagerMode = "batting" | "pitching"
type LineupStyle = "balanced" | "obp" | "power" | "contact"

type Props = {
  team: Team | null
  players: Player[]
  savedEntriesByPlayer: Record<string, SavedBattingGameEntry[]>
  pitchingEntriesByPlayer: Record<string, SavedPitchingGameEntry[]>
}

/** Team Manager view, shared by the `/manager` page and the admin dashboard. */
export default function TeamManagerDashboard({
  team,
  players,
  savedEntriesByPlayer: entriesByPlayer,
  pitchingEntriesByPlayer,
}: Props) {
  const [managerMode, setManagerMode] = useState<ManagerMode>("batting")
  const [lineupStyle, setLineupStyle] = useState<LineupStyle>("balanced")
  const leagueConfig = useMemo(() => getLeagueConfig(team?.league), [team?.league])

  const teamTotals = useMemo(() => calcBattingMetrics(Object.values(entriesByPlayer).flat()), [entriesByPlayer])
  const teamPitchingTotals = useMemo(() => calcPitchingMetrics(Object.values(pitchingEntriesByPlayer).flat()), [pitchingEntriesByPlayer])

  // teamTotals.games counts player appearances, so count distinct games separately
  const teamGameCount = useMemo(
    () => new Set(
      [...Object.values(entriesByPlayer).flat(), ...Object.values(pitchingEntriesByPlayer).flat()]
        .map((entry) => entry.gameId)
    ).size,
    [entriesByPlayer, pitchingEntriesByPlayer]
  )

  const playerSummaries = useMemo(
    () => players.map((p) => ({ player: p, metrics: calcBattingMetrics(entriesByPlayer[p.id] ?? []) })),
    [entriesByPlayer, players]
  )
  const pitcherSummaries = useMemo(
    () => players.map((p) => ({ player: p, metrics: calcPitchingMetrics(pitchingEntriesByPlayer[p.id] ?? []) })),
    [pitchingEntriesByPlayer, players]
  )

  const leaders = useMemo(() => {
    const eligible = playerSummaries.filter((s) => s.metrics.pa >= leagueConfig.manager.minimumRatePa)
    return {
      byAvg: [...eligible].sort((a, b) => b.metrics.avg - a.metrics.avg)[0],
      byHr: [...playerSummaries].sort((a, b) => b.metrics.hr - a.metrics.hr)[0],
      byRbi: [...playerSummaries].sort((a, b) => b.metrics.rbi - a.metrics.rbi)[0],
      bySb: [...playerSummaries].sort((a, b) => b.metrics.sb - a.metrics.sb)[0],
      byHits: [...playerSummaries].sort((a, b) => b.metrics.h - a.metrics.h)[0],
    }
  }, [leagueConfig, playerSummaries])

  const pitchingLeaders = useMemo(() => {
    const eligible = pitcherSummaries.filter((s) => s.metrics.outs > 0)
    return {
      byEra: [...eligible].sort((a, b) => a.metrics.era - b.metrics.era)[0],
      byWhip: [...eligible].sort((a, b) => a.metrics.whip - b.metrics.whip)[0],
      bySo: [...pitcherSummaries].sort((a, b) => b.metrics.so - a.metrics.so)[0],
      byIp: [...pitcherSummaries].sort((a, b) => b.metrics.outs - a.metrics.outs)[0],
    }
  }, [pitcherSummaries])

  const pitchingUsage = useMemo(
    () => [...pitcherSummaries].filter((s) => s.metrics.outs > 0 || s.player.positions.includes("P")).sort((a, b) => b.metrics.outs - a.metrics.outs || b.metrics.so - a.metrics.so).slice(0, 6),
    [pitcherSummaries]
  )
  const strikeoutLeaders = useMemo(
    () => [...pitcherSummaries].filter((s) => s.metrics.so > 0).sort((a, b) => b.metrics.so - a.metrics.so).slice(0, 5),
    [pitcherSummaries]
  )
  const pitchingRosterOverview = useMemo(
    () => pitcherSummaries.filter((s) => s.player.positions.includes("P")).sort((a, b) => b.metrics.outs - a.metrics.outs || b.metrics.so - a.metrics.so || (a.player.jerseyNumber ?? 999) - (b.player.jerseyNumber ?? 999)),
    [pitcherSummaries]
  )
  const hotPlayers = useMemo(
    () => [...playerSummaries].filter((s) => s.metrics.pa >= leagueConfig.manager.minimumRatePa).sort((a, b) => b.metrics.ops - a.metrics.ops || b.metrics.pa - a.metrics.pa).slice(0, 3),
    [leagueConfig, playerSummaries]
  )
  const coldPlayers = useMemo(
    () => [...playerSummaries].filter((s) => s.metrics.pa >= leagueConfig.manager.minimumRatePa).sort((a, b) => a.metrics.ops - b.metrics.ops || b.metrics.pa - a.metrics.pa).slice(0, 3),
    [leagueConfig, playerSummaries]
  )
  const suggestedLineup = useMemo(
    () => sortLineup(playerSummaries, lineupStyle, leagueConfig),
    [leagueConfig, lineupStyle, playerSummaries]
  )
  const positionBalance = useMemo(() => {
    const counts: Record<string, number> = { Pitchers: 0, Catchers: 0, Infielders: 0, Outfielders: 0, Utility: 0 }
    players.forEach((p) => { counts[getPositionGroup(p.positions[0])] += 1 })
    return counts
  }, [players])

  return (
    <div className="w-full space-y-6">
      <section className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-green-700">{team?.name ?? "No Team"}</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-green-950 sm:text-3xl">Team Manager</h1>
            <p className="mt-1 text-sm text-gray-400">{team?.currentSeasonYear ?? "-"} Season · {players.length} players</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["batting", "pitching"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setManagerMode(m)}
                className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                  managerMode === m ? "bg-green-900 text-white shadow-sm" : "border border-gray-200 bg-white text-gray-600 hover:border-green-800 hover:text-green-900"
                }`}
              >
                {m === "batting" ? "Batting" : "Pitching"}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {managerMode === "batting" ? (
          <>
            {[
              { label: "Games", value: String(teamGameCount), sub: "played", accent: true },
              { label: "AVG", value: fmtRate(teamTotals.avg), sub: "team batting" },
              { label: "OBP", value: fmtRate(teamTotals.obp), sub: "on-base" },
              { label: "OPS", value: fmtRate(teamTotals.ops), sub: "production" },
              { label: "HR", value: String(teamTotals.hr), sub: "home runs" },
              { label: "RBI", value: String(teamTotals.rbi), sub: "runs batted in" },
              { label: "SB", value: String(teamTotals.sb), sub: "stolen bases" },
              { label: "SB%", value: fmtStealPct(teamTotals.sb, teamTotals.cs), sub: "steal rate" },
            ].map(({ label, value, sub, accent }) => (
              <SummaryCard key={label} label={label} value={value} sub={sub} accent={accent} />
            ))}
          </>
        ) : (
          <>
            {[
              { label: "APP", value: String(teamPitchingTotals.games), sub: "appearances", accent: true },
              { label: "ERA", value: fmtDecimal(teamPitchingTotals.era), sub: "earned runs" },
              { label: "WHIP", value: fmtDecimal(teamPitchingTotals.whip), sub: "traffic" },
              { label: "IP", value: fmtIp(teamPitchingTotals.outs), sub: "innings" },
              { label: "SO", value: String(teamPitchingTotals.so), sub: "strikeouts" },
              { label: "BB", value: String(teamPitchingTotals.bb), sub: "walks" },
            ].map(({ label, value, sub, accent }) => (
              <SummaryCard key={label} label={label} value={value} sub={sub} accent={accent} />
            ))}
          </>
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Current View</p>
            <h2 className="mt-1 text-base font-bold text-gray-900">
              {managerMode === "batting" ? "Batting Dashboard" : "Pitching Dashboard"}
            </h2>
          </div>
          <p className="text-sm text-gray-400">Review leaders, roster balance, and suggested decisions for the selected team.</p>
        </div>
      </section>

      {managerMode === "batting" ? (
        <ManagerBattingSection
          players={players}
          playerSummaries={playerSummaries}
          leaders={leaders}
          hotPlayers={hotPlayers}
          coldPlayers={coldPlayers}
          positionBalance={positionBalance}
          suggestedLineup={suggestedLineup}
          teamTotals={teamTotals}
          leagueConfig={leagueConfig}
          lineupStyle={lineupStyle}
          setLineupStyle={setLineupStyle}
          entriesByPlayer={entriesByPlayer}
        />
      ) : (
        <ManagerPitchingSection
          pitchingLeaders={pitchingLeaders}
          pitchingUsage={pitchingUsage}
          strikeoutLeaders={strikeoutLeaders}
          pitchingRosterOverview={pitchingRosterOverview}
          teamPitchingTotals={teamPitchingTotals}
          positionBalance={positionBalance}
        />
      )}
    </div>
  )
}

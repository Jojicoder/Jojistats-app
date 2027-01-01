import PlayerHistory from "./PlayerHistory"
import PlayerPortrait from "./PlayerPortrait"
import { formatInnings } from "./innings"
import { useEffect, useMemo, useState } from "react"
import BandToggle from "../layout/BandToggle"
import ScoreHeader from "../layout/ScoreHeader"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { Link, useSearchParams } from "react-router-dom"
import { getJblData, getJblPool, getJblVisibleGames } from "../../api/jbl"
import {
  battingFromGames, battingHandFor, battingRawGameLog,
  fmtAvg, pitchingFromGames, pitchingHandFor, pitchingRawGameLog,
} from "./stats"
import { teamBadge } from "./teamTheme"
import { filterRevealedGames, isGameTimeRevealed } from "./gameReveal"
import { POOL_VERSION, poolSnapshot, type PoolSnapshot } from "./pool"
import JBLTrendChart from "./JBLTrendChart"
import JBLGameLog from "./JBLGameLog"
import PlayerStyleCard from "./PlayerStyleCard"
import { jblPercentiles, jblPitchTypes, jblSplits, jblSprayChart, jblZoneGrid, type Side } from "./analysis"
import PitchTypeTable from "./PitchTypeTable"
import { SprayChart, ZoneHeatMap } from "./FieldCharts"
import { PercentileList } from "../mlb/PercentileBars"
import { SplitStats } from "../mlb/PlayerAnalysis"
import { getStatColor } from "../mlb/playerStats"
import type { ChartMetric } from "./JBLTrendChartUtils"
import type { PitchingRoleKey } from "../../config/leagueConfig"
import type { JblGameJson } from "../../sim/jblJsonTypes"
import type { PitcherRoleAbbr, SimBatter, SimPitcher, SimPlayerMode } from "./types"
import { useResetOnChange } from "../../hooks/useResetOnChange"

function PlayerLink({ player }: { player: SimBatter | SimPitcher }) {
  const keepSeason = useKeepJblSeason()
  const query = new URLSearchParams({ view: "players", team: player.team, player: player.name })
  return <Link className="hover:underline" to={keepSeason(`/jbl?${query}`)}>{player.name}</Link>
}

// ── Batting ────────────────────────────────────────────────────────────────

export function BattingView({ batters }: { batters: SimBatter[] }) {
  return (
    <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100">
        <h2 className="jbl-section">Batters · By OPS</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100">
              <th className="py-2 pl-4 pr-2 text-left w-8">#</th>
              <th className="py-2 px-2 text-left">Player</th>
              <th className="py-2 px-2 text-left">Tm</th>
              <th className="py-2 px-3 text-right">AVG</th>
              <th className="py-2 px-3 text-right">OBP</th>
              <th className="py-2 px-3 text-right">SLG</th>
              <th className="py-2 px-3 text-right">OPS</th>
              <th className="py-2 px-3 text-right">wOBA</th>
              <th className="py-2 px-3 text-right">BABIP</th>
              <th className="py-2 px-3 text-right">K%</th>
              <th className="py-2 px-3 text-right">BB%</th>
              <th className="py-2 px-3 text-right">HR</th>
              <th className="py-2 px-3 text-right">RBI</th>
              <th className="py-2 px-4 text-right">SB</th>
            </tr>
          </thead>
          <tbody>
            {batters.map((p, i) => {
              return (
                <tr key={`${p.team}-${p.name}`} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="py-2.5 pl-4 pr-2 text-gray-400 font-mono text-xs">{i + 1}</td>
                  <td className="py-2.5 px-2 font-semibold text-gray-800 whitespace-nowrap"><PlayerLink player={p} /></td>
                  <td className="py-2.5 px-2">{teamBadge(p.team)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700">{fmtAvg(p.avg)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-700">{fmtAvg(p.obp)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-700">{fmtAvg(p.slg)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-green-700">{fmtAvg(p.ops)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-purple-700">{fmtAvg(p.woba)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-500">{fmtAvg(p.babip)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-red-500">{p.kPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right font-mono text-sky-600">{p.bbPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right font-mono text-red-600">{p.hr}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-600">{p.rbi}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-amber-600">{p.sb}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Pitching ───────────────────────────────────────────────────────────────

export function PitchingView({ pitchers }: { pitchers: SimPitcher[] }) {
  return (
    <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100">
        <h2 className="jbl-section">Pitchers · By ERA</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100">
              <th className="py-2 pl-4 pr-2 text-left w-8">#</th>
              <th className="py-2 px-2 text-left">Player</th>
              <th className="py-2 px-2 text-left">Tm</th>
              <th className="py-2 px-3 text-right">Role</th>
              <th className="py-2 px-3 text-right">W</th>
              <th className="py-2 px-3 text-right">IP</th>
              <th className="py-2 px-3 text-right">ERA</th>
              <th className="py-2 px-3 text-right">FIP</th>
              <th className="py-2 px-3 text-right">WHIP</th>
              <th className="py-2 px-3 text-right">K/9</th>
              <th className="py-2 px-3 text-right">BB/9</th>
              <th className="py-2 px-3 text-right">K%</th>
              <th className="py-2 px-3 text-right">BB%</th>
              <th className="py-2 px-4 text-right">SV</th>
            </tr>
          </thead>
          <tbody>
            {pitchers.map((p, i) => {
              const role = p.role
              const roleColor = role === "CL" ? "text-red-600" : role === "SP" ? "text-blue-700" : role === "SU" ? "text-amber-600" : "text-gray-500"
              return (
                <tr key={`${p.team}-${p.name}`} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="py-2.5 pl-4 pr-2 text-gray-400 font-mono text-xs">{i + 1}</td>
                  <td className="py-2.5 px-2 font-semibold text-gray-800 whitespace-nowrap"><PlayerLink player={p} /></td>
                  <td className="py-2.5 px-2">{teamBadge(p.team)}</td>
                  <td className={`py-2.5 px-3 text-right font-bold text-xs ${roleColor}`}>{role}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-700">{p.w}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-700">{formatInnings(p.ip)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700">{p.era.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-600">{p.fip.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-gray-700">{p.whip.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-green-700">{p.k9.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-red-500">{p.bb9.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-green-600">{p.kPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right font-mono text-red-400">{p.bbPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-4 text-right font-mono text-amber-600">{p.sv}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Roster sidebar + player detail (shown once a team is selected) ─────────

type RosterEntry =
  | { kind: "batter"; name: string; role: string; data: SimBatter }
  | { kind: "pitcher"; name: string; role: PitcherRoleAbbr; data: SimPitcher }

function pitcherRole(p: SimPitcher): PitcherRoleAbbr {
  return p.role
}

function StatTile({
  label,
  value,
  desc,
  pitchingRole,
}: {
  label: string
  value: string
  desc?: string
  pitchingRole?: PitchingRoleKey | null
}) {
  const color = getStatColor(label, value, "jbl", pitchingRole)
  return (
    <div className={`min-w-0 rounded-xl px-3 py-2.5 ring-1 ring-black/5 ${color.bg}`}>
      <p className={`text-xs font-bold uppercase tracking-widest ${color.lbl}`}>{label}</p>
      {desc && <p className="mt-0.5 text-xs text-gray-400">{desc}</p>}
      <p className={`break-words text-2xl font-extrabold tabular-nums ${color.val}`}>{value}</p>
    </div>
  )
}

function Analysis({ games, league, side, team, name }: { games: JblGameJson[]; league: PoolSnapshot["league"]; side: Side; team: string; name: string }) {
  const { pa, required, metrics } = useMemo(() => jblPercentiles(league[side], side, team, name), [league, side, team, name])
  const splits = useMemo(() => jblSplits(games, side, team, name), [games, side, team, name])
  const pitchTypes = useMemo(() => jblPitchTypes(games, side, team, name), [games, side, team, name])
  const balls = useMemo(() => jblSprayChart(games, side, team, name), [games, side, team, name])
  const zones = useMemo(() => jblZoneGrid(games, side, team, name), [games, side, team, name])
  const unit = side === "batting" ? "PA" : "batters faced"

  return (
    <>
      {metrics.length ? (
        <PercentileList metrics={metrics} note="Rank among qualified JBL players · 100 is best" />
      ) : (
        <p className="rounded-2xl bg-white p-4 text-sm text-gray-600 shadow-sm">
          Percentile rankings need {required} {unit}. This player has {pa}.
        </p>
      )}
      <SplitStats mode={side === "batting" ? "hitting" : "pitching"} splits={splits} />
      <PitchTypeTable rows={pitchTypes} side={side} />
      <div className="@container">
        <div className="grid items-start gap-4 @min-[700px]:grid-cols-2">
          {/* keys reset the chosen view when the player or side changes */}
          <SprayChart key={`spray-${side}-${name}`} balls={balls} side={side} />
          <ZoneHeatMap key={`zone-${side}-${name}`} grid={zones} side={side} />
        </div>
      </div>
    </>
  )
}

type RosterSort = "az" | "pos" | "num"

function RosterSidebar({
  entries,
  selectedName,
  rosterSort,
  onSortChange,
  onSelect,
}: {
  entries: RosterEntry[]
  selectedName: string | null
  rosterSort: RosterSort
  onSortChange: (sort: RosterSort) => void
  onSelect: (name: string) => void
}) {
  const sortedEntries = useMemo(() => {
    const copy = [...entries]
    if (rosterSort === "pos") {
      return copy.sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name))
    }
    if (rosterSort === "num") {
      return copy.sort((a, b) => (a.data.jerseyNumber ?? 999) - (b.data.jerseyNumber ?? 999))
    }
    return copy.sort((a, b) => a.name.localeCompare(b.name))
  }, [entries, rosterSort])

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="jbl-section">Team Roster</h2>
      <p className="mt-0.5 text-sm text-gray-500">{entries.length} players</p>
      <p className="mt-3 text-xs font-bold uppercase tracking-widest text-gray-400">Sort by</p>
      <select
        value={rosterSort}
        onChange={(e) => onSortChange(e.target.value as RosterSort)}
        className="mt-1 mb-3 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-base text-gray-700 shadow-sm"
      >
        <option value="az">Name (A–Z)</option>
        <option value="pos">Position</option>
        <option value="num">Jersey Number</option>
      </select>
      <div className="max-h-[65vh] space-y-2 overflow-y-auto">
        {sortedEntries.map((entry) => {
          const isSelected = selectedName === entry.name
          return (
            <button
              key={`${entry.kind}-${entry.name}`}
              type="button"
              onClick={() => onSelect(entry.name)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                isSelected ? "bg-green-900" : "bg-[#f7f8f3] hover:bg-[#eef0e9]"
              }`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold ${
                isSelected ? "bg-green-700 text-white" : "border-2 border-green-700 bg-white text-green-800"
              }`}>
                {entry.data.jerseyNumber ?? "—"}
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-base font-bold ${isSelected ? "text-white" : "text-gray-900"}`}>
                  {entry.name}
                </span>
                <span className={`text-sm ${isSelected ? "text-green-300" : "text-gray-500"}`}>
                  {entry.role}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PlayerDetail({
  teamName,
  season,
  entry,
  battingData,
  pitchingData,
  games,
  league,
  teamAvgHitting,
  teamAvgEra,
}: {
  teamName: string
  season: number
  entry: RosterEntry
  battingData?: SimBatter
  pitchingData?: SimPitcher
  games: JblGameJson[]
  league: PoolSnapshot["league"]
  teamAvgHitting: Record<ChartMetric, number>
  teamAvgEra: number
}) {
  const canToggle = Boolean(battingData && pitchingData)
  const [statsMode, setStatsMode] = useState<"hitting" | "pitching">(entry.kind === "batter" ? "hitting" : "pitching")

  useResetOnChange([entry.name, entry.kind], () => {
    setStatsMode(entry.kind === "batter" ? "hitting" : "pitching")
  })

  const jerseyNumber = battingData?.jerseyNumber ?? pitchingData?.jerseyNumber ?? null
  const positionLabel = statsMode === "hitting"
    ? (battingData?.position || "Batter")
    : pitchingData ? pitcherRole(pitchingData) : ""

  const handLabel = useMemo(() => {
    if (statsMode === "hitting") {
      const hand = battingHandFor(games, teamName, entry.name)
      return hand ? `Bats ${hand === "L" ? "Left" : "Right"}` : null
    }
    const hand = pitchingHandFor(games, teamName, entry.name)
    return hand ? `Throws ${hand === "L" ? "Left" : "Right"}` : null
  }, [games, teamName, entry.name, statsMode])

  const header = (
    <ScoreHeader
      className="jbl-heading rounded-2xl"
      eyebrow={<>{teamName} · {positionLabel}{handLabel && ` · ${handLabel}`}</>}
      title={<>
        {jerseyNumber && <span className="mr-2 text-white/70">#{jerseyNumber}</span>}
        {entry.name}
      </>}
      leading={<PlayerPortrait team={teamName} name={entry.name} season={season} size="profile" />}
      actions={canToggle && (
        <BandToggle options={[["hitting", "Batting"], ["pitching", "Pitching"]]} value={statsMode} onChange={setStatsMode} />
      )}
      stats={
        statsMode === "hitting" && battingData ? [["Games", battingData.games], ["AB", battingData.ab], ["HR", battingData.hr], ["OPS", fmtAvg(battingData.ops)]]
        : statsMode === "pitching" && pitchingData ? [["Games", pitchingData.gr], ["IP", formatInnings(pitchingData.ip)], ["ERA", pitchingData.era.toFixed(2)], ["WHIP", pitchingData.whip.toFixed(2)]]
        : undefined
      }
    />
  )

  if (statsMode === "hitting" && battingData) {
    const p = battingData
    const log = battingRawGameLog(games, teamName, p.name)
    return (
      <div className="space-y-4">
        {header}
        <PlayerHistory team={teamName} name={p.name} season={season} />
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-green-700">Batting Stats</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="AVG" value={fmtAvg(p.avg)} />
            <StatTile label="OBP" value={fmtAvg(p.obp)} />
            <StatTile label="SLG" value={fmtAvg(p.slg)} />
            <StatTile label="OPS" value={fmtAvg(p.ops)} />
            <StatTile label="wOBA" value={fmtAvg(p.woba)} />
            <StatTile label="BABIP" value={fmtAvg(p.babip)} />
            <StatTile label="K%" value={`${p.kPct.toFixed(1)}%`} />
            <StatTile label="BB%" value={`${p.bbPct.toFixed(1)}%`} />
            <StatTile label="RBI" value={String(p.rbi)} />
            <StatTile label="SB" value={String(p.sb)} />
          </div>
        </section>
        <PlayerStyleCard games={games} name={p.name} mode="hitting" />
        <Analysis games={games} league={league} side="batting" team={teamName} name={p.name} />
        <JBLTrendChart mode="hitting" log={log} teamAverage={teamAvgHitting} />
        <JBLGameLog mode="hitting" log={log} />
      </div>
    )
  }

  if (pitchingData) {
    const p = pitchingData
    const role = pitcherRole(p)
    const pitchingRole: PitchingRoleKey = role === "SP" ? "starter" : role === "CL" ? "closer" : "reliever"
    const log = pitchingRawGameLog(games, teamName, p.name)
    return (
      <div className="space-y-4">
        {header}
        <PlayerHistory team={teamName} name={p.name} season={season} />
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-green-700">Pitching Stats</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="W" value={String(p.w)} />
            <StatTile label="ERA" value={p.era.toFixed(2)} pitchingRole={pitchingRole} />
            <StatTile label="FIP" value={p.fip.toFixed(2)} pitchingRole={pitchingRole} />
            <StatTile label="WHIP" value={p.whip.toFixed(2)} pitchingRole={pitchingRole} />
            <StatTile label="K/9" value={p.k9.toFixed(1)} pitchingRole={pitchingRole} />
            <StatTile label="BB/9" value={p.bb9.toFixed(1)} pitchingRole={pitchingRole} />
            <StatTile label="K%" value={`${p.kPct.toFixed(1)}%`} />
            <StatTile label="BB%" value={`${p.bbPct.toFixed(1)}%`} />
            <StatTile label="SV" value={String(p.sv)} />
          </div>
        </section>
        <PlayerStyleCard games={games} name={p.name} mode="pitching" />
        <Analysis games={games} league={league} side="pitching" team={teamName} name={p.name} />
        <JBLTrendChart mode="pitching" log={log} teamAverage={teamAvgEra} role={role} />
        <JBLGameLog mode="pitching" log={log} />
      </div>
    )
  }

  return header
}

function TeamRosterExplorer({
  teamName,
  season,
  batters,
  pitchers,
  games,
  league,
}: {
  teamName: string
  season: number
  batters: SimBatter[]
  pitchers: SimPitcher[]
  games: JblGameJson[]
  league: PoolSnapshot["league"]
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [rosterSort, setRosterSort] = useState<RosterSort>("az")
  const [rosterOpen, setRosterOpen] = useState(false)

  const entries = useMemo<RosterEntry[]>(() => {
    const batterEntries: RosterEntry[] = batters.map((data) => ({ kind: "batter", name: data.name, role: data.position || "B", data }))
    const pitcherEntries: RosterEntry[] = pitchers.map((data) => ({ kind: "pitcher", name: data.name, role: pitcherRole(data), data }))
    return [...batterEntries, ...pitcherEntries].sort((a, b) => a.name.localeCompare(b.name))
  }, [batters, pitchers])

  const requestedPlayer = searchParams.get("player")
  const selected = entries.find((entry) => entry.name === requestedPlayer) ?? entries[0] ?? null

  const teamAvgHitting = useMemo<Record<ChartMetric, number>>(() => {
    const totalPa = batters.reduce((sum, b) => sum + b.pa, 0)
    if (totalPa <= 0) return { avg: 0, obp: 0, ops: 0 }
    return {
      avg: batters.reduce((sum, b) => sum + b.avg * b.pa, 0) / totalPa,
      obp: batters.reduce((sum, b) => sum + b.obp * b.pa, 0) / totalPa,
      ops: batters.reduce((sum, b) => sum + b.ops * b.pa, 0) / totalPa,
    }
  }, [batters])

  const teamAvgEra = useMemo(() => {
    const totalIp = pitchers.reduce((sum, p) => sum + p.ip, 0)
    if (totalIp <= 0) return 0
    return pitchers.reduce((sum, p) => sum + p.era * p.ip, 0) / totalIp
  }, [pitchers])

  const handleSelect = (name: string) => {
    setRosterOpen(false)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set("player", name)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <div className="w-full space-y-3 lg:w-80 lg:shrink-0">
        {selected && (
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-green-900 shadow-sm lg:hidden"
            aria-expanded={rosterOpen}
            onClick={() => setRosterOpen(!rosterOpen)}
          >
            Team Roster ({entries.length})
            <span>{rosterOpen ? "Close −" : "Switch player +"}</span>
          </button>
        )}
        <div className={selected && !rosterOpen ? "hidden lg:block" : ""}>
          <RosterSidebar
            entries={entries}
            selectedName={selected?.name ?? null}
            rosterSort={rosterSort}
            onSortChange={setRosterSort}
            onSelect={handleSelect}
          />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        {selected ? (
          <PlayerDetail
            teamName={teamName}
            season={season}
            entry={selected}
            battingData={batters.find((b) => b.name === selected.name)}
            pitchingData={pitchers.find((p) => p.name === selected.name)}
            games={games}
            league={league}
            teamAvgHitting={teamAvgHitting}
            teamAvgEra={teamAvgEra}
          />
        ) : (
          <div className="rounded-2xl bg-white p-6 shadow-sm text-sm text-gray-400">No players found for this team.</div>
        )}
      </div>
    </div>
  )
}

// ── Page entry point ─────────────────────────────────────────────────────

export default function PlayersTab({
  selectedTeamName,
  season,
}: {
  selectedTeamName?: string
  season: number
}) {
  const keepSeason = useKeepJblSeason()
  const [search, setSearch] = useState("")
  const [mode, setMode] = useState<SimPlayerMode>("batting")
  const [data, setData] = useState<PoolSnapshot | null>(null)
  const [games, setGames] = useState<JblGameJson[]>([])
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const { visibleThrough } = await getJblData(undefined, season)
        const loadGames = async (team?: string) =>
          filterRevealedGames(await getJblVisibleGames(visibleThrough, season, team))
        const [pool, teamGames] = await Promise.all([
          getJblPool(season),
          selectedTeamName ? loadGames(selectedTeamName) : null,
        ])
        // Without a usable file, fall back to adding up every game here
        const snapshot = (pool?.version === POOL_VERSION
          ? pool.snapshots.find((candidate) => isGameTimeRevealed(candidate.through))
          : null) ?? poolSnapshot(await loadGames())
        if (cancelled) return
        setData(snapshot)
        setGames(teamGames ?? [])
      } catch {
        if (!cancelled) setError("Failed to load JBL player stats.")
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [season, selectedTeamName])

  // A team's own numbers come from its games, which may be newer than the league file
  const batters = useMemo(() => (selectedTeamName ? battingFromGames(games) : data?.batters ?? []), [selectedTeamName, games, data])
  const pitchers = useMemo(() => (selectedTeamName ? pitchingFromGames(games) : data?.pitchers ?? []), [selectedTeamName, games, data])
  const query = search.trim().toLowerCase()
  const matches = (p: SimBatter | SimPitcher) => selectedTeamName
    ? p.team === selectedTeamName
    : `${p.name} ${p.team}`.toLowerCase().includes(query)
  const filteredBatters = batters.filter(p => p.name !== "Automatic Runner" && matches(p))
  const filteredPitchers = pitchers.filter(matches)

  if (error) return <div className="rounded-2xl bg-white p-6 shadow-sm text-sm text-red-500">{error}</div>
  if (!data) return <div className="p-4 text-sm text-gray-500">Loading...</div>

  if (selectedTeamName) {
    return (
      <>
        <Link to={keepSeason("/jbl?view=players")} className="display-type mb-3 inline-block rounded-lg bg-white px-4 py-2 text-green-900 shadow-sm hover:underline">← All JBL players</Link>
        <TeamRosterExplorer
          teamName={selectedTeamName}
          season={season}
          batters={filteredBatters}
          pitchers={filteredPitchers}
          games={games}
          league={data.league}
        />
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
        {(["batting", "pitching"] as const).map((nextMode) => (
          <button
            key={nextMode}
            type="button"
            aria-pressed={mode === nextMode}
            onClick={() => setMode(nextMode)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              mode === nextMode ? "bg-green-900 text-white" : "text-gray-500 hover:bg-white hover:text-green-900"
            }`}
          >
            {nextMode === "batting" ? `Batting · ${filteredBatters.length}` : `Pitching · ${filteredPitchers.length}`}
          </button>
        ))}
        <input type="search" aria-label="Search players or teams" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search players or teams" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:ml-auto sm:w-72" />
      </div>
      {!(mode === "batting" ? filteredBatters : filteredPitchers).length
        ? <p className="rounded-xl bg-white p-6 text-sm">No matches in this list. Try another name or switch categories.</p>
        : mode === "batting" ? <BattingView batters={filteredBatters} /> : <PitchingView pitchers={filteredPitchers} />}
    </div>
  )
}

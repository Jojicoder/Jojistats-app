// The body of a team page: leaders, where the club ranks, how it wins and who is on it.
import { Link } from "react-router-dom"
import PlayerPortrait from "./PlayerPortrait"
import { clubTones } from "./clubStyle"
import { clubLeaders, clubRanks, clubSplits, ordinal, type Record_ } from "./insights"
import { fmtAvg } from "./stats"
import { formatInnings } from "./innings"
import { findPlayerId } from "./playerId"
import { useRatings } from "./useRatings"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import type { JblGameJson } from "../../sim/jblJsonTypes"
import type { SimBatter, SimPitcher } from "./types"

type Props = {
  team: string
  season: number
  batters: SimBatter[]
  pitchers: SimPitcher[]
  leagueBatters: SimBatter[]
  leaguePitchers: SimPitcher[]
  games: JblGameJson[]
  divisionMates: string[]
}

function Card({ team, title, note, children }: { team: string; title: string; note?: string; children: React.ReactNode }) {
  const tones = clubTones(team)
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-2.5 text-white" style={{ ...tones.band, borderBottom: `4px solid ${tones.bright}` }}>
        <p className="text-sm font-extrabold uppercase tracking-widest">{title}</p>
        {note && <p className="text-xs" style={{ color: tones.glow }}>{note}</p>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  )
}

function usePlayerLink(team: string) {
  const keepSeason = useKeepJblSeason()
  return (name: string) => keepSeason(`/jbl?${new URLSearchParams({ view: "players", team, player: name })}`)
}

function RankTile({ team, label, value, rank, clubs }: { team: string; label: string; value: string; rank: number; clubs: number }) {
  const tones = clubTones(team)
  // Bar length shows standing: first place fills it
  const share = (clubs - rank + 1) / clubs
  return (
    <div className="rounded-xl bg-[#f7f8f3] px-3 py-2.5">
      <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{label}</p>
      <p className="text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: rank <= clubs / 3 ? "#0f8a4a" : rank > (clubs * 2) / 3 ? "#c2410c" : tones.dark }} />
      </div>
      <p className="mt-1 text-xs font-semibold text-slate-600">{ordinal(rank)} of {clubs}</p>
    </div>
  )
}

function RecordRow({ team, label, record }: { team: string; label: string; record: Record_ }) {
  const played = record.wins + record.losses
  const share = played ? record.wins / played : 0
  return (
    <div className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 text-sm">
      <span className="font-semibold text-slate-700">{label}</span>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full" style={{ width: `${share * 100}%`, background: clubTones(team).dark }} />
      </div>
      <span className="text-right font-bold tabular-nums text-slate-900">{record.wins}-{record.losses}</span>
    </div>
  )
}

export default function TeamOverview({ team, season, batters, pitchers, leagueBatters, leaguePitchers, games, divisionMates }: Props) {
  const tones = clubTones(team)
  const link = usePlayerLink(team)
  const ratings = useRatings(season)
  const splits = clubSplits(games, team, divisionMates)
  const teamGames = splits.home.wins + splits.home.losses + splits.away.wins + splits.away.losses
  const leaders = clubLeaders(batters, pitchers, teamGames)
  const ranks = clubRanks(leagueBatters, leaguePitchers, team)

  const lineup = [...batters].sort((a, b) => b.pa - a.pa)
  const rotation = pitchers.filter((p) => p.role === "SP").sort((a, b) => b.ip - a.ip)
  const bullpen = pitchers.filter((p) => p.role !== "SP").sort((a, b) => b.ip - a.ip)
  const groups: { title: string; players: { name: string; number: number | null; position: string; line: [string, string][] }[] }[] = [
    { title: "Position players", players: lineup.map((p) => ({ name: p.name, number: p.jerseyNumber, position: p.position || "Bench", line: [["AVG", fmtAvg(p.avg)], ["HR", String(p.hr)], ["OPS", fmtAvg(p.ops)]] })) },
    { title: "Starting rotation", players: rotation.map((p) => ({ name: p.name, number: p.jerseyNumber, position: p.role, line: [["ERA", p.era.toFixed(2)], ["W", String(p.w)], ["IP", formatInnings(p.ip)]] })) },
    { title: "Bullpen", players: bullpen.map((p) => ({ name: p.name, number: p.jerseyNumber, position: p.role, line: [["ERA", p.era.toFixed(2)], ["SV", String(p.sv)], ["IP", formatInnings(p.ip)]] })) },
  ]

  return (
    <div className="space-y-5">
      <Card team={team} title="Club leaders" note={`${season} season`}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {leaders.map((leader) => (
            <Link key={leader.label} to={link(leader.name)} className="flex flex-col items-center rounded-xl border-t-4 bg-[#f7f8f3] px-2 py-3 text-center transition hover:-translate-y-0.5 hover:shadow-md" style={{ borderTopColor: tones.dark }}>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{leader.label}</p>
              <div className="my-2"><PlayerPortrait team={team} name={leader.name} season={season} size="leader" /></div>
              <p className="max-w-full truncate text-sm font-bold text-slate-900">{leader.name}</p>
              <p className="text-2xl font-extrabold tabular-nums" style={{ color: tones.dark }}>{leader.value}</p>
            </Link>
          ))}
        </div>
      </Card>

      {ranks && (
        <>
          <Card team={team} title="At the plate" note="Rank among all JBL clubs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {([["AVG", "avg", fmtAvg], ["OBP", "obp", fmtAvg], ["SLG", "slg", fmtAvg], ["OPS", "ops", fmtAvg], ["HR", "hr", String],
                ["RBI", "rbi", String], ["SB", "sb", String], ["BB%", "bbPct", (v: number) => `${v.toFixed(1)}%`], ["K%", "kPct", (v: number) => `${v.toFixed(1)}%`]] as const).map(([label, key, show]) => (
                <RankTile key={key} team={team} label={label} value={show(ranks.totals[key])} rank={ranks.rank(key)} clubs={ranks.clubs} />
              ))}
            </div>
          </Card>
          <Card team={team} title="On the mound" note="Rank among all JBL clubs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {([["ERA", "era", (v: number) => v.toFixed(2)], ["WHIP", "whip", (v: number) => v.toFixed(2)], ["K/9", "k9", (v: number) => v.toFixed(1)], ["BB/9", "bb9", (v: number) => v.toFixed(1)], ["SV", "sv", String]] as const).map(([label, key, show]) => (
                <RankTile key={key} team={team} label={label} value={show(ranks.totals[key])} rank={ranks.rank(key)} clubs={ranks.clubs} />
              ))}
            </div>
          </Card>
        </>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card team={team} title="How they win" note={splits.streak ? `${splits.streak > 0 ? "Won" : "Lost"} ${Math.abs(splits.streak)} straight` : undefined}>
          <div className="space-y-2.5">
            <RecordRow team={team} label="Home" record={splits.home} />
            <RecordRow team={team} label="Road" record={splits.away} />
            <RecordRow team={team} label="In division" record={splits.division} />
            <RecordRow team={team} label="Other clubs" record={splits.other} />
            <RecordRow team={team} label="One-run games" record={splits.close} />
            <RecordRow team={team} label="5+ run games" record={splits.blowout} />
          </div>
          <p className="mt-3 text-sm text-slate-600">Longest winning streak: <b className="text-slate-900">{splits.longestWinStreak}</b></p>
        </Card>
        <Card team={team} title="Month by month">
          <div className="space-y-2.5">
            {splits.months.map(([month, record]) => (
              <RecordRow key={month} team={team} label={new Date(`${month}-01T00:00:00`).toLocaleDateString("en-US", { month: "long" })} record={record} />
            ))}
          </div>
        </Card>
      </div>

      {groups.map((group) => group.players.length > 0 && (
        <Card key={group.title} team={team} title={group.title} note={`${group.players.length} players`}>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {group.players.map((player) => {
              const age = findPlayerId(team, player.name, season)?.age
              const rating = ratings.get(`${team}:${player.name}`)
              return (
                <Link key={player.name} to={link(player.name)} className="flex items-center gap-3 rounded-xl border-l-4 bg-[#f7f8f3] px-3 py-2.5 transition hover:bg-[#eef0e9] hover:shadow-sm" style={{ borderLeftColor: tones.dark }}>
                  <PlayerPortrait team={team} name={player.name} season={season} size="award" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{player.name}</p>
                    <p className="truncate text-xs text-slate-600">
                      {[player.position, player.number ? `#${player.number}` : null, age ? `Age ${age}` : null].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-xs text-slate-500">
                      {player.line.map(([label, value]) => (
                        <span key={label}>{label} <b className="tabular-nums text-slate-900">{value}</b></span>
                      ))}
                    </p>
                  </div>
                  {rating && (
                    <span className="shrink-0 rounded-lg px-2 py-1 text-center text-white" style={tones.band} title="Overall rating">
                      <span className="block text-[10px] font-bold uppercase leading-none" style={{ color: tones.glow }}>OVR</span>
                      <span className="block text-lg font-extrabold leading-tight tabular-nums">{rating.overall}</span>
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        </Card>
      ))}
    </div>
  )
}

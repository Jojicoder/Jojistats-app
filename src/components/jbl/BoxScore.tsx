import { Link } from "react-router-dom"
import { teamBadge, teamColors } from "./teamTheme"
import { formatInnings, toOuts } from "./innings"
import { onDark } from "./onDark"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import type { GameData } from "./types"

type Batter = NonNullable<GameData["boxScore"]>["batters"][number]
type Pitcher = NonNullable<GameData["boxScore"]>["pitchers"][number]

const head = "px-2 py-1.5 text-right text-[10px] font-bold uppercase tracking-widest text-gray-400"
const cell = "px-2 py-1.5 text-right text-sm text-gray-800"

/** A player's name, linking to their page on the JBL players tab. */
export function PlayerLink({ name, team, className = "" }: { name: string; team: string; className?: string }) {
  const keepSeason = useKeepJblSeason()
  return (
    <Link
      to={keepSeason(`/jbl?team=${encodeURIComponent(team)}&view=players&player=${encodeURIComponent(name)}`)}
      className={`hover:underline ${className}`}
    >
      {name}
    </Link>
  )
}

function Decision({ game, name }: { game: GameData; name: string }) {
  const tag = name === game.winPitcher ? ["W", "bg-emerald-50 text-emerald-700"]
    : name === game.lossPitcher ? ["L", "bg-red-50 text-red-600"]
    : name === game.savePitcher ? ["SV", "bg-blue-50 text-blue-700"]
    : null
  if (!tag) return null
  return <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${tag[1]}`}>{tag[0]}</span>
}

function TeamBox({ game, team, lineup, batters, pitchers }: {
  game: GameData
  team: string
  lineup: string[]
  batters: Batter[]
  pitchers: Pitcher[]
}) {
  const color = onDark(teamColors(team).primary)
  const sum = (pick: (b: Batter) => number) => batters.reduce((total, b) => total + pick(b), 0)
  const outs = pitchers.reduce((total, p) => total + toOuts(p.ip), 0)
  const total = (pick: (p: Pitcher) => number) => pitchers.reduce((n, p) => n + pick(p), 0)

  return (
    <section className="rounded-2xl bg-white shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 border-b-[3px] px-4 py-3" style={{ borderColor: color, background: "#0f172a" }}>
        {teamBadge(team, "md")}
        <h3 className="display-type text-lg uppercase tracking-wide" style={{ color }}>{team}</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px]">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-3 py-1.5 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400">Batting</th>
              {["AB", "R", "H", "RBI", "BB", "SO", "HR"].map((h) => <th key={h} className={head}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {batters.map((b) => {
              const starter = lineup.includes(b.name)
              return (
                <tr key={b.name} className="border-b border-gray-50 last:border-0">
                  <td className={`py-1.5 pr-2 text-left text-sm font-bold text-gray-900 ${starter ? "pl-3" : "pl-6"}`}>
                    <PlayerLink name={b.name} team={team} />
                    {b.position && <span className="ml-1.5 text-[11px] font-semibold text-gray-400">{b.position}</span>}
                  </td>
                  <td className={cell}>{b.ab}</td>
                  <td className={cell}>{b.r}</td>
                  <td className={`${cell} ${b.h > 0 ? "font-black" : ""}`}>{b.h}</td>
                  <td className={`${cell} ${b.rbi > 0 ? "font-black" : ""}`}>{b.rbi}</td>
                  <td className={cell}>{b.bb}</td>
                  <td className={cell}>{b.so}</td>
                  <td className={`${cell} ${b.hr > 0 ? "font-black text-amber-600" : ""}`}>{b.hr}</td>
                </tr>
              )
            })}
            <tr className="border-t border-gray-200 bg-gray-50">
              <td className="px-3 py-1.5 text-left text-[10px] font-bold uppercase tracking-widest text-gray-500">Totals</td>
              {[sum((b) => b.ab), sum((b) => b.r), sum((b) => b.h), sum((b) => b.rbi), sum((b) => b.bb), sum((b) => b.so), sum((b) => b.hr)]
                .map((value, i) => <td key={i} className={`${cell} font-black`}>{value}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto border-t-4 border-gray-100">
        <table className="w-full min-w-[420px]">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-3 py-1.5 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400">Pitching</th>
              {["IP", "H", "R", "ER", "BB", "SO", "HR", "P"].map((h) => <th key={h} className={head}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {pitchers.map((p) => (
              <tr key={p.name} className="border-b border-gray-50 last:border-0">
                <td className="py-1.5 pl-3 pr-2 text-left text-sm font-bold text-gray-900">
                  <PlayerLink name={p.name} team={team} />
                  <Decision game={game} name={p.name} />
                </td>
                <td className={`${cell} font-black`}>{formatInnings(p.ip)}</td>
                <td className={cell}>{p.h}</td>
                <td className={cell}>{p.r}</td>
                <td className={cell}>{p.er}</td>
                <td className={cell}>{p.bb}</td>
                <td className={cell}>{p.so}</td>
                <td className={cell}>{p.hr}</td>
                <td className={cell}>{p.pitches ?? "–"}</td>
              </tr>
            ))}
            <tr className="border-t border-gray-200 bg-gray-50">
              <td className="px-3 py-1.5 text-left text-[10px] font-bold uppercase tracking-widest text-gray-500">Totals</td>
              {[`${Math.floor(outs / 3)}.${outs % 3}`, total((p) => p.h), total((p) => p.r), total((p) => p.er), total((p) => p.bb), total((p) => p.so), total((p) => p.hr), total((p) => p.pitches ?? 0)]
                .map((value, i) => <td key={i} className={`${cell} font-black`}>{value}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function BoxScore({ game }: { game: GameData }) {
  const box = game.boxScore
  if (!box || box.batters.length === 0) return null
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {([[game.away, game.awayLineup], [game.home, game.homeLineup]] as const).map(([team, lineup]) => (
        <TeamBox
          key={team}
          game={game}
          team={team}
          lineup={lineup}
          batters={box.batters.filter((b) => b.team === team)}
          pitchers={box.pitchers.filter((p) => p.team === team)}
        />
      ))}
    </div>
  )
}

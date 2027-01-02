import { clubTones } from "./clubStyle"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { fmtAvg } from "./stats"
import type { GameData } from "./types"
import { type JblTeam, jblTeamDivision, jblTeamSlug } from "../../api/jbl"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { DIVISIONS } from "../../sim/jblSeason"
import { TEAM_IDENTITY } from "./teamIdentity"
import { teamColors, teamLogoUrl } from "./teamTheme"

export function TeamBanner({ name, season, children }: { name: string; season?: number; children?: ReactNode }) {
  const keepSeason = useKeepJblSeason()
  const { primary, secondary } = teamColors(name)
  const overview = season !== undefined
  const href = overview ? `/jbl?view=identity&team=${encodeURIComponent(name)}` : `/jbl/teams/${jblTeamSlug(name)}`
  return (
    <section className="overflow-hidden rounded-2xl text-white shadow-sm" style={{ background: secondary }}>
      <div className="relative flex items-center gap-4 px-4 py-6 sm:gap-8 sm:px-9 sm:py-8"
        style={{ background: `linear-gradient(110deg, ${secondary} 35%, transparent), repeating-linear-gradient(115deg, transparent 0 12px, #ffffff0a 12px 14px), linear-gradient(110deg, ${secondary}, ${primary}88)` }}>
        <img src={teamLogoUrl(name)} alt="" className="size-20 shrink-0 object-contain drop-shadow-lg sm:size-32" />
        <div>
          <p className="text-xs uppercase tracking-[.17em] text-white/80">{jblTeamDivision(name)} · {overview ? season + " Season" : "Team Identity"}</p>
          <h1 className="mt-1 text-3xl leading-none sm:text-6xl">{name}</h1>
          <Link to={keepSeason(href)} className="mt-3 inline-block text-sm font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">
            {overview ? TEAM_IDENTITY[name]?.philosophy + " · Team Identity" : "Team Overview"} →
          </Link>
        </div>
      </div>
      {children}
    </section>
  )
}

export function TeamDirectory({ identity = false }: { identity?: boolean }) {
  const keepSeason = useKeepJblSeason()
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
      <h1 className="text-4xl leading-none text-slate-900">{identity ? "Team Identity" : "Team Overview"}</h1>
      <p className="mt-2 text-sm text-slate-600">{identity
        ? "Explore how each club builds its roster and the decisions to watch for on game day."
        : "The JBL is a fictional baseball league with 18 simulated teams. Choose a team for season stats, recent scores and the full roster."}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {Object.values(DIVISIONS).map(names => (
          <div key={names[0]}>
            <h2 className="border-b-2 border-slate-800 pb-2 text-xl">{jblTeamDivision(names[0])}</h2>
            <div className="mt-3 space-y-2">
              {names.map(name => {
                const tones = clubTones(name)
                return (
                  <Link key={name} to={keepSeason(identity ? `/jbl?view=identity&team=${encodeURIComponent(name)}` : `/jbl/teams/${jblTeamSlug(name)}`)}
                    className="group relative flex items-center gap-3 overflow-hidden rounded-xl p-3 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg" style={tones.band}>
                    <img src={teamLogoUrl(name)} alt="" className="pointer-events-none absolute -right-3 -top-5 size-28 object-contain opacity-20" />
                    <img src={teamLogoUrl(name)} alt="" className="relative size-14 object-contain drop-shadow-lg transition-transform group-hover:scale-110" />
                    <div className="relative flex-1">
                      <p className="display-type text-xl leading-tight">{name}</p>
                      <p className="text-xs font-semibold" style={{ color: tones.glow }}>{TEAM_IDENTITY[name]?.philosophy}</p>
                    </div>
                    <span aria-hidden="true" className="relative mr-1">→</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function SeasonReport({ team, teams, players, recent }: {
  team: JblTeam
  teams: JblTeam[]
  players: number
  recent: GameData[]
}) {
  const games = team.wins + team.losses
  const diff = team.rs - team.ra
  const division = teams.filter(t => t.league === team.league)
  const rank = 1 + division.filter(t => t.pct > team.pct).length
  const tied = division.some(t => t.id !== team.id && t.pct === team.pct)
  const scores = recent.map(g => g.home === team.name
    ? [g.finalScore.home, g.finalScore.away]
    : [g.finalScore.away, g.finalScore.home])
  const results = scores.map(([own, opponent]) => own > opponent ? "W" : own < opponent ? "L" : "T")
  const scored = scores.reduce((sum, [own]) => sum + own, 0)
  const allowed = scores.reduce((sum, [,opponent]) => sum + opponent, 0)
  const close = scores.filter(([own, opponent]) => Math.abs(own - opponent) === 1)
  const closeWins = close.filter(([own, opponent]) => own > opponent).length
  const wins = results.filter(r => r === "W").length
  const losses = results.filter(r => r === "L").length
  const scale = Math.max(1, ...teams.flatMap(t => [t.rsPerGame, t.raPerGame]))
  return (
    <>
      <dl className="grid grid-cols-3 gap-y-4 bg-black/20 py-4 text-center sm:grid-cols-6">
        {[
          ["Record", `${team.wins}–${team.losses}`], ["Win pct", games ? fmtAvg(team.pct) : "—"],
          ["Division", games ? `${tied ? "T-" : "#"}${rank}` : "—"],
          ["Run diff", `${diff > 0 ? "+" : ""}${diff}`], ["Games", games], ["Players", players],
        ].map(([label, value]) => (
          <div key={label} className="border-white/15 not-first:border-l">
            <dt className="text-xs uppercase tracking-widest text-white/75">{label}</dt>
            <dd className="display-type text-3xl leading-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 bg-white p-5 text-slate-900 sm:grid-cols-2 sm:px-8">
        <div>
          <h2 className="mb-2 text-xl">Runs per game</h2>
          {([["Scored", team.rsPerGame, team.rs], ["Allowed", team.raPerGame, team.ra]] as const).map(([label, rate, total]) => (
            <div key={label} className="flex items-center gap-3 text-sm tabular-nums">
              <span className="w-14 text-slate-600">{label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full" style={{ width: rate / scale * 100 + "%", background: label === "Scored" ? "var(--mlb-secondary)" : "#94a3b8" }} />
              </div>
              <strong>{rate.toFixed(2)}</strong>
              <span className="w-20 text-right text-xs text-slate-500">{total} total</span>
            </div>
          ))}
          {games > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              {diff === 0 ? "Scoring and allowing the same number of runs." :
                `Averaging ${(Math.abs(diff) / games).toFixed(2)} ${diff > 0 ? "more" : "fewer"} runs per game than opponents.`}
            </p>
          )}
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-7">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-xl">{results.length ? `Last ${results.length} ${results.length === 1 ? "game" : "games"} · ${wins}–${losses}` : "Recent form"}</h2>
            {results.length > 0 && <span className="text-xs text-slate-500">Latest →</span>}
          </div>
          <div className="flex gap-1.5">
            {results.slice().reverse().map((r, i) => (
              <span key={i} className={`display-type flex-1 rounded-md py-1 text-center text-xl ${r === "W" ? "bg-emerald-100 text-emerald-900" : r === "L" ? "bg-red-100 text-red-800" : "bg-gray-100"}`}>{r}</span>
            ))}
            {!results.length && <p className="text-sm text-slate-500">No completed games yet.</p>}
          </div>
          {results.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              {scored} runs scored, {allowed} allowed.{close.length > 0 && ` Went ${closeWins}–${close.length - closeWins} in one-run games.`}
            </p>
          )}
        </div>
      </div>
    </>
  )
}

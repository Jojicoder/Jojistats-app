import { useEffect, useRef, useState, type ReactNode } from "react"
import { getJblStats, JBL_SEASONS, type JblSeasonStats } from "../../api/jbl"
import { ballparks } from "../record/ballparks"
import { drawOutfield } from "../record/drawOutfield"
import PlayerPortrait from "./PlayerPortrait"
import { teamBadge, teamColors, teamLogoUrl } from "./teamTheme"
import type { ClubBusiness } from "./business"
import { loadBusiness } from "./businessData"
import { SponsorLink } from "./SponsorLogo"
import { TEAM_FACTS } from "./teamFacts"

const money = (usd: number) => {
  const sign = usd < 0 ? "−" : ""
  const v = Math.abs(usd)
  return v >= 1e6 ? `${sign}$${(v / 1e6).toFixed(1)}M` : `${sign}$${Math.round(v / 1000)}K`
}
const count = (n: number) => n.toLocaleString("en-US")
const rankOf = (clubs: ClubBusiness[], club: ClubBusiness, value: (c: ClubBusiness) => number) =>
  1 + clubs.filter((c) => value(c) > value(club)).length

type Year = { season: number; clubs: ClubBusiness[] }

/** The park, the money and the season, under the club's philosophy. */
export default function TeamProfileDetails({ team, season }: { team: string; season: number }) {
  const [years, setYears] = useState<Year[]>([])
  const [stats, setStats] = useState<JblSeasonStats | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(JBL_SEASONS.filter((y) => y <= season).sort()
      .map(async (y) => ({ season: y, clubs: await loadBusiness(y) })))
      .then(async (all) => {
        // Before Opening Day the latest figures are last season's
        const played = all.filter((y) => y.clubs.some((c) => c.homeGames.length))
        const latest = played.at(-1)
        const totals = latest ? await getJblStats(latest.season).catch(() => null) : null
        if (cancelled) return
        setYears(played)
        setStats(totals)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [season])

  const facts = TEAM_FACTS[team]
  const latest = years.at(-1)
  const club = latest?.clubs.find((c) => c.team === team)
  const park = club && ballparks.get(club.venue)
  const batters = stats?.batters.filter((b) => b.team === team) ?? []
  const pitchers = stats?.pitchers.filter((p) => p.team === team) ?? []
  const top = <T,>(rows: T[], value: (row: T) => number) => [...rows].sort((a, b) => value(b) - value(a))[0]
  const leaders = [
    ["Home runs", top(batters, (b) => b.hr), "hr"],
    ["Runs batted in", top(batters, (b) => b.rbi), "rbi"],
    ["Hits", top(batters, (b) => b.h), "h"],
    ["Wins", top(pitchers, (p) => p.w), "w"],
    ["Strikeouts", top(pitchers, (p) => p.so), "so"],
    ["Saves", top(pitchers, (p) => p.sv), "sv"],
  ] as const

  const { primary, secondary } = teamColors(team)
  // The darker of the two club colours carries white type; the other picks out details
  const [dark, bright] = lightness(primary) < lightness(secondary) ? [primary, secondary] : [secondary, primary]
  const band = { background: `linear-gradient(120deg, ${dark}, color-mix(in srgb, ${dark} 55%, #0b1220))` }
  const glow = `color-mix(in srgb, ${bright} 55%, white)`
  const pct = club ? club.wins / Math.max(1, club.wins + club.losses) : 0

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {facts && (
        <section className="relative overflow-hidden rounded-2xl p-6 text-white shadow-md" style={band}>
          <img src={teamLogoUrl(team)} alt="" className="pointer-events-none absolute -right-10 -top-6 h-72 w-72 object-contain opacity-15" />
          <div className="relative flex h-full flex-col">
            <p className="text-xs font-bold uppercase tracking-[0.25em] opacity-70">About the club</p>
            <p className="display-type mt-2 text-7xl leading-none" style={{ color: glow }}>{facts.founded}</p>
            <p className="text-xs uppercase tracking-widest opacity-70">Founded</p>
            <p className="mt-4 max-w-md text-lg font-semibold leading-relaxed">{facts.story}</p>
            <div className="mt-auto grid grid-cols-2 gap-3 pt-5">
              <Tile label="Home" value={facts.home} />
              <Tile label="Mascot" value={facts.mascot} />
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3 text-slate-900">
              {teamBadge(facts.rival, "lg")}
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-red-700">Rival</p>
                <p className="display-type text-2xl leading-tight">{facts.rival}</p>
              </div>
            </div>
          </div>
        </section>
      )}
      {latest && club && park && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-md">
          <div className="relative">
            <Stadium venue={club.venue} color={bright} boards={club.boards} />
            <div className="absolute left-4 top-3 text-white drop-shadow">
              <h2 className="text-4xl leading-none text-white">{club.venue}</h2>
              <p className="text-sm font-semibold">{count(club.capacity)} seats</p>
            </div>
          </div>
          <div className="grid grid-cols-4 divide-x divide-gray-100 border-b border-gray-100 text-center">
            {([["Lines", park.corner], ["Alleys", park.gap], ["Center", park.center], ["Wall", park.height]] as const).map(([label, ft]) => (
              <div key={label} className="py-3">
                <p className="display-type text-3xl leading-none">{ft}<span className="text-base text-slate-400"> ft</span></p>
                <p className="text-xs uppercase tracking-widest text-slate-500">{label}</p>
              </div>
            ))}
          </div>
          <div className="p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold">Average crowd, {latest.season}</span>
              <span className="display-type text-3xl">{count(club.average)}</span>
            </div>
            <div className="mt-1 h-4 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${club.fill * 100}%`, background: dark }} />
            </div>
            <p className="mt-2 flex justify-between text-sm text-slate-600">
              <span>{Math.round(club.fill * 100)}% full</span>
              <span>${club.averageTicket.toFixed(0)} a seat</span>
              <span>{club.sellouts} sellouts</span>
            </p>
          </div>
        </section>
      )}
      {latest && club && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-md">
          <div className="p-5 text-white" style={band}>
            <h2 className="text-3xl leading-none text-white">{latest.season} money</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Tile big label={`Revenue · No. ${rankOf(latest.clubs, club, (c) => c.revenue)} of ${latest.clubs.length}`} value={money(club.revenue)} />
              <Tile big label={`${club.profit < 0 ? "Loss" : "Profit"} · No. ${rankOf(latest.clubs, club, (c) => c.profit)} of ${latest.clubs.length}`} value={money(club.profit)} />
            </div>
          </div>
          <div className="p-5">
            <Split title="Where it came from" total={club.revenue} rows={[
              ["Tickets", club.income.tickets, dark], ["Food and merchandise", club.income.concessions, bright],
              ["League share", club.income.league, "#94a3b8"], ["Sponsors", club.income.sponsors, "#f59e0b"],
            ]} />
            <Split title="Where it went" total={club.expenses} rows={[
              ["Player payroll", club.costs.payroll, "#1e293b"], ["Running game days", club.costs.gamedays, "#64748b"],
              ["Front office", club.costs.frontOffice, "#cbd5e1"],
            ]} />
          </div>
        </section>
      )}
      {latest && club && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-md">
          <div className="p-5 text-white" style={band}>
            <h2 className="text-3xl leading-none text-white">{latest.season} season</h2>
            <p className="display-type mt-2 text-6xl leading-none">{club.wins}<span style={{ color: glow }}>–</span>{club.losses}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: glow }} />
            </div>
            <p className="mt-1 text-sm opacity-80">{pct.toFixed(3).replace(/^0/, "")} winning percentage</p>
          </div>
          <div className="p-5">
            {leaders.some(([, row]) => row) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {leaders.map(([label, row, key]) => row && (
                  <div key={label} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3" style={{ borderLeft: `4px solid ${dark}` }}>
                    <PlayerPortrait team={team} name={row.name} season={latest.season} size="leader" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs uppercase tracking-widest text-slate-500">{label}</p>
                      <p className="truncate font-bold">{row.name}</p>
                    </div>
                    <p className="display-type text-4xl leading-none" style={{ color: dark }}>{(row as unknown as Record<string, number>)[key]}</p>
                  </div>
                ))}
              </div>
            )}
            <h3 className="mt-4 text-sm font-bold">Sponsors</h3>
            <div className="mt-2 flex flex-wrap gap-3">{club.boards.map((id) => id && <SponsorLink key={id} id={id} scale={2} />)}</div>
          </div>
        </section>
      )}
    </div>
  )
}

const lightness = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16)
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114
}

/** The club's park from above home plate, with this season's boards. */
function Stadium({ venue, color, boards }: { venue: string; color: string; boards: (string | null)[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext("2d")
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    const sky = ctx.createLinearGradient(0, 0, 0, 420)
    sky.addColorStop(0, "#0b1730")
    sky.addColorStop(1, "#14472f")
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 720, 420)
    drawOutfield(ctx, 360, 405, 0.78, venue, color, undefined, boards)
    // The diamond: 90 feet between bases, drawn at the same scale
    const side = 90 * Math.SQRT1_2 * 0.78
    ctx.beginPath()
    ctx.moveTo(360, 405)
    ctx.lineTo(360 + side, 405 - side)
    ctx.lineTo(360, 405 - 2 * side)
    ctx.lineTo(360 - side, 405 - side)
    ctx.closePath()
    ctx.fillStyle = "#926043"
    ctx.fill()
    ctx.strokeStyle = "#ffffffaa"
    ctx.lineWidth = 1.5
    ctx.stroke()
  }, [venue, color, boards])
  return <canvas ref={ref} width={1440} height={840} role="img" aria-label={`${venue} from above`} className="block w-full" />
}

function Tile({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-xl bg-white/10 p-3">
      <p className="text-xs uppercase tracking-widest opacity-70">{label}</p>
      <p className={`display-type leading-tight ${big ? "text-4xl" : "text-2xl"}`}>{value}</p>
    </div>
  )
}

/** One bar cut into its parts, with a legend. */
function Split({ title, total, rows }: { title: string; total: number; rows: [string, number, string][] }): ReactNode {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="text-sm font-bold">{title}</h3>
      <div className="mt-2 flex h-7 overflow-hidden rounded-lg">
        {rows.map(([label, value, color]) => (
          <div key={label} title={`${label}: ${money(value)}`} style={{ width: `${value / total * 100}%`, minWidth: 4, background: color }} />
        ))}
      </div>
      <ul className="mt-2 grid gap-x-4 text-sm sm:grid-cols-2">
        {rows.map(([label, value, color]) => (
          <li key={label} className="flex items-center gap-2 py-0.5">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: color }} />
            <span className="flex-1 text-slate-600">{label}</span>
            <span className="font-mono font-semibold">{money(value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

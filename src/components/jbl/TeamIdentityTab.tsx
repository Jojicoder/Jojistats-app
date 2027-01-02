import { TEAM_IDENTITY } from "./teamIdentity"
import { teamColors } from "./teamTheme"
import TeamProfileDetails from "./TeamProfileDetails"
import { TeamBanner, TeamDirectory } from "./TeamProfile"

export default function TeamIdentityTab({ teamName, season }: { teamName: string; season: number | null }) {
  const club = TEAM_IDENTITY[teamName]
  if (!club?.philosophy) return <TeamDirectory identity />
  const { primary, secondary } = teamColors(teamName)
  return (
    <div className="space-y-5">
      <TeamBanner name={teamName} />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <p className="flex items-center gap-2 text-sm uppercase tracking-widest" style={{ color: secondary }}>
            <span className="h-1 w-8" style={{ background: primary }} />{club.philosophy}
          </p>
          <h2 className="mt-3 max-w-xl text-4xl leading-none text-slate-900 sm:text-5xl">{club.tagline}</h2>
          <p className="mt-4 max-w-prose leading-relaxed text-slate-600">{club.profile}</p>
          <div className="mt-7 border-l-4 p-5" style={{ borderColor: primary, backgroundColor: primary + "10" }}>
            <p className="text-xs uppercase tracking-widest text-slate-600">Game plan · Example</p>
            <h3 className="display-type mt-1 text-2xl" style={{ color: secondary }}>{club.situation}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{club.strategy}</p>
          </div>
        </section>
        <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-3xl leading-none text-slate-900">Building the roster</h2>
          <dl className="mt-5 divide-y divide-slate-200 border-t border-slate-200">
            {[["Draft", club.draft], ["Free agency", club.freeAgency], ["Trades", club.trade]].map(([label, text], i) => (
              <div key={label} className="relative py-5 pl-12">
                <dt className="display-type text-xl leading-tight" style={{ color: secondary }}>
                  <span aria-hidden="true" className="absolute left-0 text-3xl leading-none text-slate-400">0{i + 1}</span>
                  {label}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-slate-600">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {season !== null && <TeamProfileDetails key={season} team={teamName} season={season} />}
    </div>
  )
}

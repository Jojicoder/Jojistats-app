import PlayerPortrait from "./PlayerPortrait"
import { SponsorLink } from "./SponsorLogo"
import { prizeMoney, useHeroAwards } from "./heroAward"

/** The award under a finished game. Render it only once the result may be seen. */
export default function HeroBanner({ gameId, season }: { gameId: string; season: number }) {
  const award = useHeroAwards(season).find((a) => a.gameId === gameId)
  if (!award) return null
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl border-t-4 border-amber-400 bg-white p-4 shadow-sm">
      <PlayerPortrait team={award.team} name={award.player} season={season} size="leader" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">{award.sponsorName} Player of the Game</p>
        <p className="text-xl font-extrabold text-slate-900">{award.player}</p>
        <p className="text-sm text-slate-600">{award.team} · {award.line}</p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <SponsorLink id={award.sponsor} scale={1.5} />
        <p className="text-sm text-slate-600">Prize <b className="font-mono text-slate-900">{prizeMoney(award.prizeUsd)}</b></p>
      </div>
    </section>
  )
}

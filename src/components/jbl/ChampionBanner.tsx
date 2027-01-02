import { clubTones } from "./clubStyle"
import { teamLogoUrl } from "./teamTheme"

export default function ChampionBanner({ team }: { team: string }) {
  const tones = clubTones(team)
  return (
    <div className="relative mt-4 flex items-center gap-5 overflow-hidden rounded-2xl px-5 py-6 text-white shadow-md" style={tones.band}>
      <img src={teamLogoUrl(team)} alt="" className="pointer-events-none absolute -right-6 -top-10 h-60 w-60 object-contain opacity-15" />
      <img src={teamLogoUrl(team)} alt="" className="relative h-24 w-24 object-contain drop-shadow-lg" />
      <div className="relative">
        <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-300">★ Champion ★</p>
        <p className="display-type text-4xl leading-none sm:text-5xl">{team}</p>
      </div>
    </div>
  )
}

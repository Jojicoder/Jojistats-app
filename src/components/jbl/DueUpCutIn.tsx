import PlayerPortrait from "./PlayerPortrait"

/** Shown over the field while the sides change: who is coming to bat. */
export default function DueUpCutIn({ team, season, inning, batters, color }: {
  team: string
  season: number
  inning: string
  batters: { order: number; name: string }[]
  color: string
}) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex select-none flex-col items-center justify-center gap-[3%] bg-slate-950/75 text-white"
      style={{ animation: "cutInFade 0.2s ease-out both" }}
    >
      <div className="text-center">
        <p className="text-[clamp(1.25rem,6vw,3rem)] font-black leading-none tracking-widest">CHANGE</p>
        <p className="mt-1 text-[clamp(0.65rem,2.5vw,1.1rem)] font-black uppercase tracking-widest text-slate-300">
          {inning} · Due up
        </p>
      </div>
      <ol className="flex w-full max-w-3xl justify-center gap-[3%] px-[3%]">
        {batters.map((batter, i) => (
          <li
            key={batter.order}
            className="flex w-[24%] min-w-0 flex-col items-center overflow-hidden rounded-xl bg-slate-900/90 pb-1 ring-1 ring-white/15"
            style={{ borderTop: `4px solid ${color}`, animation: `cutInSlide 0.35s ease-out ${0.15 + i * 0.18}s both` }}
          >
            <PlayerPortrait team={team} name={batter.name} season={season} size="cutin" />
            <p className="w-full truncate px-1 text-center text-[clamp(0.6rem,2.2vw,1.1rem)] font-black">
              <span className="mr-1 text-slate-400">{batter.order}</span>
              {batter.name}
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}

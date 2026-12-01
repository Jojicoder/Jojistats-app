import type { Award } from "../../utils/seasonSummary"

export default function ArchiveAwards({ awards }: { awards: Award[] }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {awards.map((award) => (
        <div key={award.title} className="rounded-xl bg-[#f7f8f3] p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-green-700">{award.title}</p>
          <p className="mt-2 text-2xl font-extrabold text-green-950">{award.value}</p>
          {award.winners.length === 0 ? (
            <p className="mt-1 text-sm text-gray-400">No winner yet</p>
          ) : (
            <ul className="mt-1 space-y-0.5">
              {award.winners.map((player) => (
                <li key={player.id} className="truncate text-sm font-semibold text-gray-700">
                  {player.jersey_number != null && (
                    <span className="mr-1.5 text-xs text-gray-400">#{player.jersey_number}</span>
                  )}
                  {player.name}
                </li>
              ))}
            </ul>
          )}
          {award.requirement && <p className="mt-2 text-xs text-gray-400">{award.requirement}</p>}
        </div>
      ))}
    </div>
  )
}

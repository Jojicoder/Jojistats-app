import type { JblFormEntry, JblTeamForm } from "../../sim/jblJsonTypes"
import { formLevel } from "./formLevel"

function FormRows({ title, entries, numbered }: { title: string; entries: JblFormEntry[]; numbered?: boolean }) {
  if (entries.length === 0) return null
  return (
    <div>
      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">{title}</p>
      <ul>
        {entries.map((entry, i) => {
          const level = formLevel(entry.form)
          return (
            <li key={entry.name} className="flex items-center gap-2 border-b border-gray-100 py-1 last:border-0">
              {numbered && <span className="w-4 shrink-0 text-right display-type text-sm text-gray-400">{i + 1}</span>}
              <span className="display-type min-w-0 flex-1 truncate text-base text-gray-800">{entry.name}</span>
              <span className={`display-type w-20 shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-center text-xs ${level.chip} ${level.text}`}>
                {level.arrow} {level.label}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function FormReport({ teams }: { teams: { name: string; color: string; form: JblTeamForm }[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="scoreboard score-band border-b-[3px] border-[#ce392d] px-4 py-2">
        <span className="display-type text-lg uppercase tracking-wide text-[#fff4db]">Today's Form</span>
      </div>
      <div className="grid gap-6 p-4 sm:grid-cols-2 sm:p-5">
        {teams.map(({ name, color, form }) => (
          <div key={name} className="min-w-0 space-y-3">
            <p className="display-type truncate text-lg tracking-wide" style={{ color }}>{name}</p>
            <FormRows title="Starting Lineup" entries={form.lineup} numbered />
            <FormRows title="Bench" entries={form.bench} />
            <FormRows title="Starting Pitcher" entries={form.pitchers.slice(0, 1)} />
            <FormRows title="Bullpen" entries={form.pitchers.slice(1)} />
          </div>
        ))}
      </div>
    </div>
  )
}

import { MLB_FIRST_SEASON, MLB_SEASON } from "../../api/mlb"

const SEASONS = Array.from({ length: MLB_SEASON - MLB_FIRST_SEASON + 1 }, (_, i) => MLB_SEASON - i)

/** Header season picker. It turns amber for past seasons so they are not mistaken for now. */
export default function SeasonSelect({ season, onChange }: { season: number; onChange: (season: number) => void }) {
  return (
    <select
      value={season}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`rounded-md border px-2 py-1 text-xs font-bold ${
        season === MLB_SEASON ? "border-gray-200 bg-white text-gray-700" : "border-amber-500 bg-amber-100 text-amber-900"
      }`}
      aria-label="Season"
    >
      {SEASONS.map((year) => (
        <option key={year} value={year}>{year}</option>
      ))}
    </select>
  )
}

import { MLB_FIRST_SEASON, MLB_SEASON } from "../../api/mlb"

type Props = {
  season: number
  onChange: (season: number) => void
  /** Earliest season offered, e.g. when a franchise started later. */
  from?: number
}

export default function SeasonSelect({ season, onChange, from = MLB_FIRST_SEASON }: Props) {
  // Keep the chosen season in the list even if it is older than `from`
  const first = Math.min(season, Math.max(from, MLB_FIRST_SEASON))
  const seasons = Array.from({ length: MLB_SEASON - first + 1 }, (_, i) => MLB_SEASON - i)
  return (
    <select
      value={season}
      onChange={(e) => onChange(Number(e.target.value))}
      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-700"
      aria-label="Season"
    >
      {seasons.map((year) => (
        <option key={year} value={year}>{year}</option>
      ))}
    </select>
  )
}

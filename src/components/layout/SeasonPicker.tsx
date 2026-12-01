type Props = {
  season: number
  /** Choices, newest first. */
  seasons: number[]
  current: number
  onChange: (season: number) => void
}

/** Header season picker. It turns amber away from the current season so the two are not mistaken. */
export default function SeasonPicker({ season, seasons, current, onChange }: Props) {
  return (
    <select
      value={season}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`rounded-md border px-2 py-1 text-xs font-bold ${
        season === current ? "border-gray-200 bg-white text-gray-700" : "border-amber-500 bg-amber-100 text-amber-900"
      }`}
      aria-label="Season"
    >
      {seasons.map((year) => (
        <option key={year} value={year}>{year}</option>
      ))}
    </select>
  )
}

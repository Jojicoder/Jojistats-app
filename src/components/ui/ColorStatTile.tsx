import type { getStatColor } from "../mlb/playerStats"

/** Compact stat card. The caller decides the colour, since it depends on the league. */
export default function ColorStatTile({
  label, value, color,
}: {
  label: string
  value: string
  color: ReturnType<typeof getStatColor>
}) {
  return (
    <div className={`flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 rounded-xl px-3 py-2.5 ring-1 ring-black/5 ${color.bg}`}>
      <p className={`text-sm font-bold uppercase tracking-wide ${color.lbl}`}>{label}</p>
      <p className={`text-2xl font-extrabold tabular-nums ${color.val}`}>{value}</p>
    </div>
  )
}

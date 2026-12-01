import type { getStatColor } from "../mlb/playerStats"

/** Small centred stat. The caller decides the colour, since it depends on the league. */
export default function ColorStatTile({
  label, value, color,
}: {
  label: string
  value: string
  color: ReturnType<typeof getStatColor>
}) {
  return (
    <div className={`rounded-xl p-3 text-center ${color.bg}`}>
      <p className={`text-xs font-bold uppercase tracking-widest ${color.lbl}`}>{label}</p>
      <p className={`mt-1.5 text-xl font-extrabold ${color.val}`}>{value}</p>
    </div>
  )
}

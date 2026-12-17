/** Compact headline number. `accent` renders the dark highlight version. */
export default function SummaryCard({
  label, value, sub, accent = false,
}: {
  label: string
  value: string
  sub?: string
  accent?: boolean
}) {
  return (
    <div className={`min-w-0 rounded-xl px-3 py-2.5 ring-1 ring-black/5 ${accent ? "scoreboard score-band text-[#fff4db]" : "bg-white shadow-sm"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className={`text-sm font-bold uppercase tracking-wide ${accent ? "text-[#fff4db]" : "text-gray-600"}`}>{label}</p>
        <p className={`display-type text-3xl tabular-nums ${accent ? "text-white" : "text-green-950"}`}>{value}</p>
      </div>
      {sub && <p className={`mt-1 text-xs ${accent ? "text-[#fff4db]/80" : "text-gray-600"}`}>{sub}</p>}
    </div>
  )
}

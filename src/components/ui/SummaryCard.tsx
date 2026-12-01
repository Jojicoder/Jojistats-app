/** Large headline number. `accent` renders the dark green highlight version. */
export default function SummaryCard({
  label, value, sub, accent = false,
}: {
  label: string
  value: string
  sub?: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-2xl p-4 shadow-sm sm:p-5 ${accent ? "bg-green-800 text-white" : "border border-gray-100 bg-white"}`}>
      <p className={`text-xs font-bold uppercase tracking-widest ${accent ? "text-green-300" : "text-gray-400"}`}>{label}</p>
      <p className={`mt-2 text-3xl font-extrabold tracking-tight ${accent ? "text-white" : "text-green-950"}`}>{value}</p>
      {sub && <p className={`mt-1 text-xs ${accent ? "text-green-400" : "text-gray-400"}`}>{sub}</p>}
    </div>
  )
}

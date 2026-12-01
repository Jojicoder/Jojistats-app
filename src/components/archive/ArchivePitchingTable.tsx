import type { PlayerRow } from "../../api/supabase-api"
import { fmtDecimal, fmtIp, type calcPitchingMetrics } from "../../utils/metrics"

export type ArchivePitcherRow = {
  player: PlayerRow
  metrics: ReturnType<typeof calcPitchingMetrics>
}

const COLUMNS = ["G", "IP", "H", "R", "ER", "BB", "SO", "HR", "ERA", "WHIP"]

export default function ArchivePitchingTable({ rows }: { rows: ArchivePitcherRow[] }) {
  if (rows.length === 0) {
    return <p className="mt-4 text-sm text-gray-400">No pitching stats recorded for this season.</p>
  }

  return (
    <div className="mt-4 overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-left text-xs font-bold uppercase tracking-wide text-gray-400">
            <th className="pb-3 pr-5">Player</th>
            {COLUMNS.map((label) => (
              <th key={label} className={`pb-3 pr-4 ${label === "ERA" ? "text-green-800" : ""}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {rows.map(({ player, metrics: m }) => (
            <tr key={player.id}>
              <td className="whitespace-nowrap py-3 pr-5 font-semibold text-gray-900">
                {player.jersey_number != null && (
                  <span className="mr-1.5 text-xs text-gray-400">#{player.jersey_number}</span>
                )}
                {player.name}
              </td>
              <td className="py-3 pr-4 text-gray-500">{m.games}</td>
              <td className="py-3 pr-4 text-gray-500">{fmtIp(m.outs)}</td>
              <td className="py-3 pr-4 text-gray-500">{m.h}</td>
              <td className="py-3 pr-4 text-gray-500">{m.r}</td>
              <td className="py-3 pr-4 text-gray-500">{m.er}</td>
              <td className="py-3 pr-4 text-gray-500">{m.bb}</td>
              <td className="py-3 pr-4 text-gray-500">{m.so}</td>
              <td className="py-3 pr-4 text-gray-500">{m.hr}</td>
              <td className="py-3 pr-4 font-bold text-green-900">{m.outs > 0 ? fmtDecimal(m.era) : "—"}</td>
              <td className="py-3 pr-4 text-gray-500">{m.outs > 0 ? fmtDecimal(m.whip) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

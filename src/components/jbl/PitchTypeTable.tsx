import type { PitchTypeRow, Side } from "./analysis"

const rate = (value: number | null) => (value == null ? "—" : value.toFixed(3).replace(/^0/, ""))
const percent = (value: number | null) => (value == null ? "—" : `${(value * 100).toFixed(1)}%`)

export default function PitchTypeTable({ rows, side }: { rows: PitchTypeRow[]; side: Side }) {
  const pitching = side === "pitching"
  const columns = ["Pitch", pitching ? "Usage" : "Seen", "MPH", "Whiff", "AB", "AVG", "SLG"]

  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">Pitch types</h2>
      <p className="mt-1 text-xs text-gray-600">
        {pitching ? "What this pitcher throws and how hitters do against it." : "How this hitter does against each pitch."}
      </p>
      {rows.length ? (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
              <thead>
                <tr className="bg-[#f7f8f3] text-gray-600">
                  {columns.map((col) => <th key={col} scope="col" className="px-1 py-2 first:text-left sm:px-1.5">{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.type} className="border-b border-gray-100 text-gray-800 hover:bg-green-50">
                    <th scope="row" className="px-1 py-3 text-left capitalize sm:px-1.5">{row.type}</th>
                    <td className="px-1 sm:px-1.5">{percent(row.usage)}</td>
                    <td className="px-1 sm:px-1.5">{row.velo == null ? "—" : row.velo.toFixed(1)}</td>
                    <td className="px-1 sm:px-1.5">{percent(row.whiff)}</td>
                    <td className="px-1 sm:px-1.5">{row.atBats}</td>
                    <td className="px-1 sm:px-1.5">{rate(row.avg)}</td>
                    <td className="bg-green-50 px-1 text-green-900 sm:px-1.5">{rate(row.slg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-gray-600">
            {pitching ? "Usage = share of pitches thrown" : "Seen = share of pitches faced"} · AVG and SLG use the last pitch of each at-bat
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-gray-500">No pitches recorded for this season.</p>
      )}
    </section>
  )
}

import { useEffect, useState } from "react"
import { getJblTransactions, JBL_SEASONS, type JblTransaction } from "../../api/jbl"
import { playerMoves } from "./playerMoves"

const formatDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

/** A player's in-season moves up to the season shown; nothing for a man who never moved. */
export default function PlayerHistory({ team, name, season }: { team: string; name: string; season: number }) {
  const [moves, setMoves] = useState<JblTransaction[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all(JBL_SEASONS.filter((year) => year <= season).map((year) => getJblTransactions(year))).then((years) => {
      if (!cancelled) setMoves(years.flat())
    })
    return () => {
      cancelled = true
    }
  }, [season])

  const history = playerMoves(moves, team, name)
  if (!history.length) return null

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-green-700">Transactions</p>
      <ol className="space-y-2 text-sm">
        {history.map((move) => (
          <li key={`${move.date}-${move.text}`} className="flex flex-wrap gap-x-4">
            <span className="w-28 shrink-0 font-semibold tabular-nums text-gray-500">{formatDate(move.date)}</span>
            <span className="text-gray-800">{move.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

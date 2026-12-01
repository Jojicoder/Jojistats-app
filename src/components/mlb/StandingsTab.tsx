import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getStandings } from "../../api/mlb"
import { useResetOnChange } from "../../hooks/useResetOnChange"
import { teamPath } from "./teamPath"
import type { DivisionRecord } from "./types"
import WildCardTable from "./WildCardTable"

// ── Standings ─────────────────────────────────────────────────────────

const DIVISION_ORDER = [
  "American League East", "American League Central", "American League West",
  "National League East", "National League Central", "National League West",
]

// 1994 introduced it, but that postseason was cancelled
const FIRST_WILD_CARD_SEASON = 1995

const LEAGUES = [
  { name: "American League", prefix: "American" },
  { name: "National League", prefix: "National" },
]

export default function StandingsTab({
  selectedTeamId,
  season,
}: {
  selectedTeamId?: number | null
  season: number
}) {
  const [divisions, setDivisions] = useState<DivisionRecord[] | null>(null)
  const [error, setError] = useState("")
  const [mode, setMode] = useState<"division" | "wildcard">("division")

  useResetOnChange([season], () => {
    setDivisions(null)
    setError("")
  })

  useEffect(() => {
    let cancelled = false
    getStandings(season)
      .then((found) => !cancelled && setDivisions(found))
      .catch(() => !cancelled && setError("Failed to load standings."))
    return () => {
      cancelled = true
    }
  }, [season])

  if (!divisions && !error) return <div className="p-4 text-sm text-gray-500">Loading...</div>
  if (error) return <div className="rounded-2xl bg-white p-6 shadow-sm text-sm text-red-500">{error}</div>

  const sorted = [...(divisions ?? [])].sort(
    (a, b) => DIVISION_ORDER.indexOf(a.name) - DIVISION_ORDER.indexOf(b.name)
  )

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
        No standings are available for the {season} season.
      </div>
    )
  }

  // Seasons before the wild card only have the regular tables
  const hasWildCard = season >= FIRST_WILD_CARD_SEASON
  const shownMode = hasWildCard ? mode : "division"

  const modeToggle = hasWildCard && (
    <div className="flex gap-2">
      {([["division", "Divisions"], ["wildcard", "Wild Card"]] as const).map(([key, label]) => (
        <button
          key={key}
          onClick={() => setMode(key)}
          className={`rounded-full px-4 py-1.5 text-sm font-bold ${shownMode === key ? "bg-green-900 text-white" : "bg-white text-gray-600 shadow-sm hover:bg-gray-50"}`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  if (shownMode === "wildcard") {
    return (
      <div className="space-y-4">
        {modeToggle}
        <WildCardTable key={season} season={season} selectedTeamId={selectedTeamId} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {modeToggle}
      {LEAGUES.map(({ name, prefix }) => {
        const leagueDivs = sorted.filter((d) => d.name.startsWith(prefix))
        return (
          <section key={prefix}>
            <h2 className="mb-3 text-sm font-extrabold uppercase tracking-widest text-green-900">
              {name}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {leagueDivs.map((div) => (
                <div key={div.name} className="rounded-2xl bg-white p-4 shadow-sm">
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-green-700">
                    {div.name.replace("American League", "AL").replace("National League", "NL")}
                  </p>
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[260px] text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-gray-400">
                        <th className="pb-1.5 text-left font-semibold">Team</th>
                        <th className="pb-1.5 text-right font-semibold w-8">W</th>
                        <th className="pb-1.5 text-right font-semibold w-8">L</th>
                        <th className="pb-1.5 text-right font-semibold w-12">PCT</th>
                        <th className="pb-1.5 text-right font-semibold w-10">GB</th>
                      </tr>
                    </thead>
                    <tbody>
                      {div.teamRecords.map((row, i) => {
                        const isSelected = row.team.id === selectedTeamId

                        return (
                        <tr
                          key={row.team.id}
                          className={`border-b border-gray-50 last:border-0 ${
                            isSelected
                              ? "border-l-4 border-l-green-900 bg-green-50"
                              : ""
                          }`}
                        >
                          <td className="py-1.5 pr-2">
                            <div className="flex items-center gap-1.5">
                              <img
                                src={`https://www.mlbstatic.com/team-logos/${row.team.id}.svg`}
                                alt=""
                                className="h-5 w-5 shrink-0 object-contain"
                              />
                              <Link
                                to={teamPath(row.team.id, season)}
                                className={`font-medium hover:underline ${
                                  isSelected || i === 0 ? "text-green-900" : "text-gray-700"
                                }`}
                              >
                                {row.team.name}
                              </Link>
                            </div>
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-gray-700">{row.wins}</td>
                          <td className="py-1.5 text-right tabular-nums text-gray-700">{row.losses}</td>
                          <td className="py-1.5 text-right tabular-nums text-gray-500">
                            {row.winningPercentage}
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-gray-400">
                            {i === 0 ? "—" : row.gamesBack}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getAwards, getPostseason, getStandings, type AwardWinner, type PostseasonSeries } from "../../api/mlb"
import type { DivisionRecord } from "./types"
import { useResetOnChange } from "../../hooks/useResetOnChange"
import { teamPath } from "./teamPath"
import { withSeason } from "./season"

const ROUND_NAMES: Record<PostseasonSeries["round"], string> = {
  F: "Wild Card",
  D: "Division Series",
  L: "Championship Series",
  W: "World Series",
}
const ROUND_ORDER: PostseasonSeries["round"][] = ["F", "D", "L", "W"]

const logo = (id: number) => `https://www.mlbstatic.com/team-logos/${id}.svg`

type Archive = { standings: DivisionRecord[]; series: PostseasonSeries[]; awards: AwardWinner[] }

export default function ArchiveTab({ season }: { season: number }) {
  const [data, setData] = useState<Archive | null>(null)
  const [error, setError] = useState("")

  useResetOnChange([season], () => {
    setData(null)
    setError("")
  })

  useEffect(() => {
    let cancelled = false
    Promise.all([getStandings(season), getPostseason(season), getAwards(season)])
      .then(([standings, series, awards]) => !cancelled && setData({ standings, series, awards }))
      .catch(() => !cancelled && setError(`Failed to load the ${season} season.`))
    return () => {
      cancelled = true
    }
  }, [season])

  const records = data?.standings.flatMap(group => group.teamRecords) ?? []
  const mostWins = Math.max(0, ...records.map(team => team.wins))
  const worldSeries = data?.series.find((s) => s.round === "W")
  const champion = worldSeries?.teams.find((t) => t.isWinner)

  return (
    <div className="space-y-5">
      {error && <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">{error}</div>}
      {!error && !data && <div className="p-4 text-sm text-gray-500">Loading...</div>}

      {data && (
        <>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h3 className="league-section">{season} season</h3>
            {mostWins > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-sm text-slate-600">Most regular-season wins</span>
                {records.filter(row => row.wins === mostWins).map(row => (
                  <Link key={row.team.id} to={teamPath(row.team.id, season)} className="flex items-center gap-2 hover:underline">
                    <img src={logo(row.team.id)} alt="" className="size-9 object-contain" />
                    <span className="display-type text-xl">{row.team.name} · {row.wins}–{row.losses}</span>
                  </Link>
                ))}
              </div>
            )}
            {champion ? (
              <div className="mt-4 flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
                <img src={logo(champion.id)} alt="" className="size-16 object-contain" />
                <div>
                  <div className="text-xs font-black uppercase tracking-widest text-amber-800">World Series champion</div>
                  <Link to={teamPath(champion.id, season)} className="display-type text-3xl leading-none text-gray-900 hover:underline">{champion.name}</Link>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-gray-500">No World Series result for this season.</p>
            )}
          </div>

          {data.awards.length > 0 && (
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
              <h3 className="league-section">Awards</h3>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.awards.map((award) => (
                  <div key={award.id} className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                    <img
                      src={`https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_96,q_auto:best/v1/people/${award.personId}/headshot/67/current`}
                      alt=""
                      className="h-12 w-12 rounded-full bg-gray-200 object-cover"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{award.name}</div>
                      <div className="display-type text-xl text-gray-900">{award.player}</div>
                    </div>
                    {award.teamId && <img src={logo(award.teamId)} alt="" className="h-7 w-7 object-contain" />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.series.length > 0 && (
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
              <h3 className="league-section">Postseason</h3>
              <div className="mt-3 space-y-4">
                {ROUND_ORDER.map((round) => {
                  const list = data.series.filter((s) => s.round === round)
                  if (list.length === 0) return null
                  return (
                    <div key={round}>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{ROUND_NAMES[round]}</div>
                      <ul className="mt-1 divide-y divide-gray-100">
                        {list.map((s) => {
                          const winner = s.teams.find((t) => t.isWinner)
                          const loser = s.teams.find((t) => !t.isWinner)
                          const last = [...s.games].reverse().find((g) => g.final)
                          return (
                            <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                              {winner && loser ? (
                                <>
                                  <img src={logo(winner.id)} alt="" className="h-6 w-6 object-contain" />
                                  <Link to={teamPath(winner.id, season)} className="font-bold text-gray-900 hover:underline">{winner.name}</Link>
                                  <span className="font-mono text-xs text-gray-500">{winner.wins}-{loser.wins}</span>
                                  <span className="text-gray-400">over <Link to={teamPath(loser.id, season)} className="hover:underline">{loser.name}</Link></span>
                                  {last && (
                                    <Link to={withSeason(`/mlb/games/${last.gamePk}`, season)} className="ml-auto text-xs font-semibold text-green-800 hover:underline">
                                      Final game
                                    </Link>
                                  )}
                                </>
                              ) : (
                                <span className="text-gray-400">{s.teams[0].name} vs {s.teams[1].name}</span>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.standings.map((division) => (
              <div key={division.name} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
                <div className="px-4 py-3 text-xs font-black uppercase tracking-widest text-green-900">{division.name}</div>
                <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      <th className="px-4 py-1 text-left">Team</th>
                      <th className="px-2 py-1 text-right">W</th>
                      <th className="px-2 py-1 text-right">L</th>
                      <th className="px-2 py-1 text-right">PCT</th>
                      <th className="px-4 py-1 text-right">GB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {division.teamRecords.map((row) => (
                      <tr key={row.team.id} className="border-t border-gray-50">
                        <td className="px-4 py-2">
                          <Link to={teamPath(row.team.id, season)} className="flex items-center gap-2 font-semibold text-gray-800 hover:underline">
                            <img src={logo(row.team.id)} alt="" className="h-6 w-6 object-contain" />
                            {row.team.name}
                          </Link>
                        </td>
                        <td className="px-2 py-2 text-right font-mono">{row.wins}</td>
                        <td className="px-2 py-2 text-right font-mono">{row.losses}</td>
                        <td className="px-2 py-2 text-right font-mono">{row.winningPercentage}</td>
                        <td className="px-4 py-2 text-right font-mono text-gray-500">{row.gamesBack}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getStandings } from "../../api/mlb"
import { teamPath } from "./teamPath"
import { withSeason } from "./season"
import type { DivisionRecord, MLBTeam } from "./types"

export default function ClubDirectory({ season, teams, players }: {
  season: number
  teams: MLBTeam[]
  players: boolean
}) {
  const [groups, setGroups] = useState<DivisionRecord[] | null>(null)
  const [search, setSearch] = useState("")
  useEffect(() => {
    let cancelled = false
    getStandings(season).then(data => {
      if (!cancelled) setGroups(data)
    }).catch(() => { if (!cancelled) setGroups([]) })
    return () => { cancelled = true }
  }, [season])

  if (!groups) return <p className="rounded-xl bg-white p-5">Loading clubs…</p>
  const names = new Map(teams.map(t => [t.id, t.name]))
  if (!groups.length && !teams.length) return <p className="rounded-xl bg-white p-5">No club records available for {season}.</p>
  const clubs = groups.length ? groups.map(group => ({
    name: group.name.replace("American League ", "AL ").replace("National League ", "NL "),
    rows: group.teamRecords.map(({team, wins, losses}) => ({...team, name: names.get(team.id) ?? team.name, record: `${wins}–${losses}`})),
  })) : [{name: "MLB", rows: teams.map(team => ({...team, record: ""}))}]
  const filtered = clubs.map(group => ({
    ...group, rows: group.rows.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase())),
  })).filter(group => group.rows.length)
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="league-section">{players ? "Choose a roster" : "Clubs"} · {season}</h2>
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a team" aria-label="Find a team"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-72" />
      </div>
      {!filtered.length && <p className="text-sm text-slate-600">No teams match that name.</p>}
      <div className={`grid gap-6 sm:grid-cols-2 ${clubs.length >= 6 ? "lg:grid-cols-3" : ""}`}>
        {filtered.map(group => (
          <div key={group.name}>
            <h3 className="display-type border-b-2 border-slate-800 pb-2 text-xl">{group.name}</h3>
            <div className="divide-y divide-slate-200">
              {group.rows.map(team => (
                <Link key={team.id} to={players ? withSeason(`/mlb?view=players&teamId=${team.id}`, season) : teamPath(team.id, season)}
                  className="group flex items-center gap-3 py-3 hover:bg-slate-50">
                  <img src={`https://www.mlbstatic.com/team-logos/${team.id}.svg`} alt="" className="size-10 object-contain transition-transform group-hover:scale-110" />
                  <span className="display-type flex-1 text-xl leading-tight">{team.name}</span>
                  <span className="text-sm tabular-nums text-slate-600">{team.record}</span>
                  <span aria-hidden="true" className="mr-1 text-slate-500">→</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

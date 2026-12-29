import { useEffect, useState } from "react"
import { getAllTeams } from "../api/mlb"
import type { MLBTeam } from "../components/mlb/types"

const empty: MLBTeam[] = []

/** The selector and directory should use the same season's franchise names. */
export function useMlbTeams(season: number) {
  const [result, setResult] = useState<{ season: number; teams: MLBTeam[] }>()
  useEffect(() => {
    let cancelled = false
    getAllTeams(season)
      .then(teams => {
        if (!cancelled) setResult({ season, teams: [...teams].sort((a, b) => a.name.localeCompare(b.name)) })
      })
      .catch(() => { if (!cancelled) setResult({ season, teams: empty }) })
    return () => { cancelled = true }
  }, [season])
  return result?.season === season ? result.teams : empty
}

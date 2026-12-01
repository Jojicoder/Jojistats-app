import { useEffect, useMemo, useState } from "react"
import { fetchOpponentNames, type GameRow } from "../api/supabase-api"

const cacheKey = (teamId: number) => `jojistats-opponents-${teamId}`

function readCache(teamId: number): string[] {
  try {
    const names = JSON.parse(localStorage.getItem(cacheKey(teamId)) ?? "[]")
    return Array.isArray(names) ? names : []
  } catch {
    return []
  }
}

/**
 * Every opponent from all seasons, most recent first. `recentGames` adds games
 * saved since loading, and the last list is cached for recording offline.
 */
export function useOpponentNames(teamId: number | null, recentGames: Pick<GameRow, "team_id" | "opponent_name">[]) {
  const [loaded, setLoaded] = useState<{ teamId: number; names: string[] } | null>(null)

  useEffect(() => {
    if (teamId == null) return
    let cancelled = false
    fetchOpponentNames(teamId)
      .then((names) => {
        if (cancelled) return
        setLoaded({ teamId, names })
        try {
          localStorage.setItem(cacheKey(teamId), JSON.stringify(names))
        } catch { /* storage full - suggestions still work online */ }
      })
      // Offline: fall back to the cached list
      .catch(() => !cancelled && setLoaded({ teamId, names: readCache(teamId) }))
    return () => {
      cancelled = true
    }
  }, [teamId])

  return useMemo(() => {
    if (teamId == null) return []
    const saved = loaded?.teamId === teamId ? loaded.names : readCache(teamId)
    const recent = recentGames.filter((game) => game.team_id === teamId).map((game) => game.opponent_name)
    return [...new Set([...recent, ...saved].map((name) => name.trim()).filter(Boolean))]
  }, [teamId, loaded, recentGames])
}

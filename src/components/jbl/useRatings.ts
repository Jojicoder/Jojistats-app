import { useEffect, useState } from "react"
import { getJblDraft } from "../../api/jbl"

export type Rating = { overall: number; change: number | null }
type Change = { team: string; player: string; overallBefore: number; overallAfter: number }

// The off-season progression file holds both years: "before" is the season that
// just ended, "after" the one it leads into.
export function useRatings(season: number) {
  const [ratings, setRatings] = useState<Map<string, Rating>>(new Map())

  useEffect(() => {
    let cancelled = false
    getJblDraft()
      .then((files) => {
        const progression = files?.progression as { season: number; changes: Change[] } | null | undefined
        if (cancelled || !progression) return
        const after = season === progression.season
        if (!after && season !== progression.season - 1) return setRatings(new Map())
        setRatings(new Map(progression.changes.map((c) => [`${c.team}:${c.player}`, {
          overall: after ? c.overallAfter : c.overallBefore,
          change: after ? c.overallAfter - c.overallBefore : null,
        }])))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [season])

  return ratings
}

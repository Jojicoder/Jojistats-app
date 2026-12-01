import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { getJblSeason, JBL_SEASONS } from "../api/jbl"

/**
 * The season chosen in the JBL header, kept in `?season=`. Without it the app
 * shows the current season: the newest one with a finished game, so `season`
 * is null for a moment while that is looked up.
 */
export function useJblSeason() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [current, setCurrent] = useState<number | null>(null)
  const requested = Number(searchParams.get("season"))

  useEffect(() => {
    getJblSeason().then(setCurrent).catch(() => {})
  }, [])

  const season = JBL_SEASONS.includes(requested) ? requested : current

  const setSeason = (next: number) =>
    setSearchParams((params) => {
      const updated = new URLSearchParams(params)
      if (next === current) updated.delete("season")
      else updated.set("season", String(next))
      // A chosen day or player belongs to the season being left
      updated.delete("date")
      updated.delete("player")
      return updated
    })

  return { season, current, setSeason }
}

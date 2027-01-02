import { useSearchParams } from "react-router-dom"
import { JBL_CURRENT_SEASON, JBL_SEASONS } from "../api/jbl"

/** Keep explicit season selections in the URL across JBL tabs. */
export function useJblSeason() {
  const [searchParams, setSearchParams] = useSearchParams()
  const current = JBL_CURRENT_SEASON
  const requested = Number(searchParams.get("season"))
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

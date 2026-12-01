import { useSearchParams } from "react-router-dom"
import { MLB_SEASON } from "../api/mlb"
import { parseSeason } from "../components/mlb/season"

/** The season chosen in the MLB header, kept in the URL so it follows the tabs. */
export function useMlbSeason() {
  const [searchParams, setSearchParams] = useSearchParams()
  const season = parseSeason(searchParams.get("season"))

  const setSeason = (next: number) =>
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (next === MLB_SEASON) params.delete("season")
      else params.set("season", String(next))
      // A chosen day or player belongs to the season being left
      params.delete("date")
      params.delete("playerId")
      return params
    })

  return { season, setSeason }
}

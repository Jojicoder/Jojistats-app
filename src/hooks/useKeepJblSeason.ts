import { useSearchParams } from "react-router-dom"

/** Returns a function that carries the chosen JBL season over to another URL. */
export function useKeepJblSeason() {
  const [searchParams] = useSearchParams()
  const season = searchParams.get("season")
  return (url: string) => (season ? `${url}${url.includes("?") ? "&" : "?"}season=${season}` : url)
}

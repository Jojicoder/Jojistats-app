import { MLB_FIRST_SEASON, MLB_SEASON } from "../../api/mlb"

/** A valid season from a `?season=` value; anything else means this season. */
export function parseSeason(value: string | null) {
  const season = Number(value)
  return Number.isInteger(season) && season >= MLB_FIRST_SEASON && season <= MLB_SEASON ? season : MLB_SEASON
}

/** Adds the season to a URL; this season keeps the short form. */
export const withSeason = (url: string, season: number) =>
  season === MLB_SEASON ? url : `${url}${url.includes("?") ? "&" : "?"}season=${season}`

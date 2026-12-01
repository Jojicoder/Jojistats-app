import { MLB_SEASON } from "../../api/mlb"

/** Team page for a season; the current season keeps the short URL. */
export const teamPath = (teamId: number, season = MLB_SEASON) =>
  season === MLB_SEASON ? `/mlb/teams/${teamId}` : `/mlb/teams/${teamId}?season=${season}`

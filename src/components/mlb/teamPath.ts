import { MLB_SEASON } from "../../api/mlb"
import { withSeason } from "./season"

/** Team page for a season; this season keeps the short URL. */
export const teamPath = (teamId: number, season = MLB_SEASON) => withSeason(`/mlb/teams/${teamId}`, season)

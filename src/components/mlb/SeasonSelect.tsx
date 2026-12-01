import { MLB_FIRST_SEASON, MLB_SEASON } from "../../api/mlb"
import SeasonPicker from "../layout/SeasonPicker"

const SEASONS = Array.from({ length: MLB_SEASON - MLB_FIRST_SEASON + 1 }, (_, i) => MLB_SEASON - i)

export default function SeasonSelect({ season, onChange }: { season: number; onChange: (season: number) => void }) {
  return <SeasonPicker season={season} seasons={SEASONS} current={MLB_SEASON} onChange={onChange} />
}

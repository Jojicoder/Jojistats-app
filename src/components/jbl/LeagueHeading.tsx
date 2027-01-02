import LeagueBanner from "../layout/LeagueBanner"
import { JBL_TABS, type JblView } from "../../config/leagueTabs"
import { teamLogoUrl } from "./teamTheme"

const copy = {
  players: "Search by player or club, then open a name for game logs and splits.",
  today: "Pick a date to see the matchups, open a box score or replay a game.",
  news: "Follow pennant races, milestones and roster moves across the league.",
  standings: "Each division winner advances. The next three best records earn wild cards.",
  leaders: "The top five players in each batting and pitching category.",
  playoffs: "Six clubs chase the title. The top two seeds enter in the Division Series.",
  draft: "Follow each pick from the draft board to the roster.",
  business: "Crowds, ticket prices, sponsor deals and what each club makes.",
  companies: "The sponsors: their sites, what they sell and how their year went.",
  archive: "Revisit the season’s standout clubs, individual awards and postseason results.",
  youtube: "Watch game highlights from the JBL Baseball channel.",
}

export default function LeagueHeading({ view, season, team }: {
  view: JblView
  season: number | null
  team?: string
}) {
  if (view === "team" || view === "identity" || (team && view === "players")) return null
  const title = JBL_TABS.find(tab => tab.view === view)?.label
  return (
    <div className="mb-4">
      <LeagueBanner
        label={season && view !== "draft" && view !== "youtube" ? `JBL · ${season} season` : "JBL"}
        title={title ?? "JBL"}
        description={copy[view]}
        logo={team ? teamLogoUrl(team) : undefined}
      />
    </div>
  )
}

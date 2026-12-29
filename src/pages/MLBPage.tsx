import { useMlbTeams } from "../hooks/useMlbTeams"
import { useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import LeagueBanner from "../components/layout/LeagueBanner"
import ClubDirectory from "../components/mlb/ClubDirectory"
import PageShell from "../components/layout/PageShell"
import PlayersTab from "../components/mlb/PlayersTab"
import ArchiveTab from "../components/mlb/ArchiveTab"
import LeadersTab from "../components/mlb/LeadersTab"
import NewsTab from "../components/mlb/NewsTab"
import PlayoffsTab from "../components/mlb/PlayoffsTab"
import StandingsTab from "../components/mlb/StandingsTab"
import TodayGamesTab from "../components/mlb/TodayGamesTab"
import SeasonSelect from "../components/mlb/SeasonSelect"
import { teamPath } from "../components/mlb/teamPath"
import { useMlbSeason } from "../hooks/useMlbSeason"
import { leagueTabs, MLB_TABS, parseView, type MlbView } from "../config/leagueTabs"
import { applyGlobalMLBTheme, clearGlobalMLBTheme, getTeamThemeStyle } from "../components/mlb/teamTheme"

const descriptions: Record<MlbView, string> = {
  team: "Explore regular-season records, rosters and results from the MLB Stats API. Choose a season back to 1901.",
  players: "Pick a club to search its roster, compare splits and explore individual game logs.",
  today: "Choose a date for matchups, live scores and box scores.",
  news: "Track trades, signings and roster moves. Select a club to narrow the list.",
  standings: "Compare win percentages and games behind across both leagues.",
  leaders: "Explore the top five in each category and open a player’s season stats.",
  playoffs: "Follow each series through the bracket. Open a finished game to see the box score.",
  archive: "Revisit the season’s best records, award winners and postseason results.",
}

export default function MLBPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get("view")
  const activeView = parseView(MLB_TABS, requestedView)
  const initialTeamId = Number(searchParams.get("teamId"))
  const initialPlayerId = Number(searchParams.get("playerId"))
  const { season, setSeason } = useMlbSeason()
  const selectedTeamId = Number.isInteger(initialTeamId) && initialTeamId > 0 ? initialTeamId : null

  const mlbTeams = useMlbTeams(season)

  useEffect(() => {
    if (activeView === "team" && selectedTeamId) {
      navigate(teamPath(selectedTeamId, season), { replace: true })
    }
  }, [activeView, selectedTeamId, season, navigate])

  useEffect(() => {
    applyGlobalMLBTheme(selectedTeamId)
    return () => clearGlobalMLBTheme()
  }, [selectedTeamId])

  const selectedTeam = mlbTeams.find((team) => team.id === selectedTeamId)

  const handleChangeTeam = (name: string) => {
    const team = mlbTeams.find((candidate) => candidate.name === name)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete("playerId")
      if (team) next.set("teamId", String(team.id))
      else next.delete("teamId")
      next.set("view", activeView)
      return next
    })
  }

  const handleChangeView = (view: string) => {
    const nextView = view as MlbView
    if (nextView === "team" && selectedTeamId) {
      navigate(teamPath(selectedTeamId, season))
      return
    }
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set("view", nextView)
      return next
    })
  }

  return (
    <PageShell
      variant="mlb"
      style={getTeamThemeStyle(selectedTeamId)}
      headerProps={{
        teamName: selectedTeam?.name ?? "",
        teams: mlbTeams.map((team) => team.name),
        onChangeTeam: handleChangeTeam,
        placeholder: "Select a team...",
        seasonControl: <SeasonSelect season={season} onChange={setSeason} />,
      }}
      activeView={activeView}
      onChangeView={handleChangeView}
      tabs={leagueTabs(MLB_TABS)}
    >
      <div className="league-content mx-auto max-w-[1500px] space-y-4">
        {!(activeView === "players" && selectedTeamId) && (
          <LeagueBanner
            label={`MLB · ${season} season`}
            title={MLB_TABS.find(tab => tab.view === activeView)?.label ?? "MLB"}
            description={descriptions[activeView]}
            logo={selectedTeamId ? `https://www.mlbstatic.com/team-logos/team-cap-on-dark/${selectedTeamId}.svg` : undefined}
          />
        )}
        {(activeView === "team" || (activeView === "players" && !selectedTeamId)) && (
          <ClubDirectory key={`${season}-${activeView}`} season={season} teams={mlbTeams} players={activeView === "players"} />
        )}
        {activeView === "today" && <TodayGamesTab selectedTeamId={selectedTeamId} season={season} />}
        {activeView === "standings" && <StandingsTab selectedTeamId={selectedTeamId} season={season} />}
        {activeView === "news" && <NewsTab selectedTeamId={selectedTeamId} season={season} />}
        {activeView === "leaders" && <LeadersTab season={season} />}
        {activeView === "playoffs" && <PlayoffsTab season={season} />}
        {activeView === "archive" && <ArchiveTab season={season} />}
        {activeView === "players" && (
          <PlayersTab
            season={season}
            teams={mlbTeams}
            selectedTeamId={selectedTeamId}
            initialPlayerId={
              Number.isInteger(initialPlayerId) && initialPlayerId > 0
                ? initialPlayerId
                : null
            }
          />
        )}
      </div>
    </PageShell>
  )
}

import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import ScoreHeader from "../components/layout/ScoreHeader"
import PageShell from "../components/layout/PageShell"
import PlayersTab from "../components/mlb/PlayersTab"
import ArchiveTab from "../components/mlb/ArchiveTab"
import LeadersTab from "../components/mlb/LeadersTab"
import NewsTab from "../components/mlb/NewsTab"
import PlayoffsTab from "../components/mlb/PlayoffsTab"
import StandingsTab from "../components/mlb/StandingsTab"
import TodayGamesTab from "../components/mlb/TodayGamesTab"
import { getAllTeams } from "../api/mlb"
import SeasonSelect from "../components/mlb/SeasonSelect"
import { teamPath } from "../components/mlb/teamPath"
import { useMlbSeason } from "../hooks/useMlbSeason"
import { leagueTabs, MLB_TABS, parseView, type MlbView } from "../config/leagueTabs"
import type { MLBTeam } from "../components/mlb/types"
import LeagueIntro, { type LeagueIntroTab } from "../components/layout/LeagueIntro"
import { applyGlobalMLBTheme, clearGlobalMLBTheme, getTeamThemeStyle } from "../components/mlb/teamTheme"

const MLB_INTRO_TABS: readonly LeagueIntroTab[] = [
  { view: "players", label: "Players", text: "Look up players and their stats for the selected season." },
  { view: "today", label: "Today's Games", text: "Scores and the schedule for the selected day." },
  { view: "news", label: "News", text: "Transactions: trades, signings and other roster moves." },
  { view: "standings", label: "Standings", text: "Division standings and team records." },
  { view: "leaders", label: "Leaders", text: "Who leads the league in batting and pitching." },
  { view: "playoffs", label: "Playoffs", text: "The postseason bracket and results." },
  { view: "archive", label: "Archive", text: "Past seasons with their awards and postseason results." },
]

export default function MLBPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get("view")
  const initialView = parseView(MLB_TABS, requestedView)
  const initialTeamId = Number(searchParams.get("teamId"))
  const initialPlayerId = Number(searchParams.get("playerId"))
  const { season, setSeason } = useMlbSeason()
  const [activeView, setActiveView] = useState<MlbView>(initialView)
  const [mlbTeams, setMlbTeams] = useState<MLBTeam[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(
    Number.isInteger(initialTeamId) && initialTeamId > 0 ? initialTeamId : null
  )

  useEffect(() => {
    getAllTeams()
      .then((data) => setMlbTeams([...data].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {})
  }, [])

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
    setSelectedTeamId(team?.id ?? null)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (team) next.set("teamId", String(team.id))
      else next.delete("teamId")
      next.set("view", activeView)
      return next
    })
  }

  const handleChangeView = (view: string) => {
    const nextView = view as MlbView
    if (nextView === "team") {
      if (selectedTeamId) {
        navigate(teamPath(selectedTeamId, season))
      } else {
        setActiveView("team")
      }
      return
    }

    setActiveView(nextView)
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
        {activeView !== "team" && activeView !== "players" && (
          <ScoreHeader
            className="mb-4 rounded-2xl"
            eyebrow={<>MLB{season ? ` · ${season} Season` : ""}</>}
            title={MLB_TABS.find((tab) => tab.view === activeView)?.label}
          />
        )}
        {activeView === "team" && (
          <LeagueIntro
            label="MLB"
            title="Major League Baseball, season by season"
            lead="Real MLB data from the MLB Stats API. Use the season picker at the top to look at any season back to 1901."
            facts={["Seasons since 1901", "Data: MLB Stats API"]}
            tabs={MLB_INTRO_TABS}
            onOpenTab={handleChangeView}
          />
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
    </PageShell>
  )
}

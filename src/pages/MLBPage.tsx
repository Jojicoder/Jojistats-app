import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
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
import { applyGlobalMLBTheme, clearGlobalMLBTheme, getTeamThemeStyle } from "../components/mlb/teamTheme"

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
        {activeView === "team" && (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-gray-500">Select a team from the header to view Team Overview.</p>
          </div>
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

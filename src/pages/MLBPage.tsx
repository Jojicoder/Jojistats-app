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
import { getAllTeams, MLB_FIRST_SEASON, MLB_SEASON } from "../api/mlb"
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
  // Only the Players tab reads ?season=; other tabs show the current season
  const requestedSeason = Number(searchParams.get("season"))
  const playersSeason =
    Number.isInteger(requestedSeason) && requestedSeason >= MLB_FIRST_SEASON && requestedSeason <= MLB_SEASON
      ? requestedSeason
      : MLB_SEASON
  const changePlayersSeason = (season: number) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (season === MLB_SEASON) next.delete("season")
      else next.set("season", String(season))
      next.delete("playerId")
      return next
    })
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
      navigate(`/mlb/teams/${selectedTeamId}`, { replace: true })
    }
  }, [activeView, selectedTeamId, navigate])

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
        navigate(`/mlb/teams/${selectedTeamId}`)
      } else {
        setActiveView("team")
      }
      return
    }

    setActiveView(nextView)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set("view", nextView)
      if (next.has("season")) {
        next.delete("season")
        next.delete("playerId")
      }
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
        {activeView === "today" && <TodayGamesTab selectedTeamId={selectedTeamId} />}
        {activeView === "standings" && <StandingsTab selectedTeamId={selectedTeamId} />}
        {activeView === "news" && <NewsTab selectedTeamId={selectedTeamId} />}
        {activeView === "leaders" && <LeadersTab />}
        {activeView === "playoffs" && <PlayoffsTab />}
        {activeView === "archive" && <ArchiveTab />}
        {activeView === "players" && (
          <PlayersTab
            season={playersSeason}
            onSeasonChange={changePlayersSeason}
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

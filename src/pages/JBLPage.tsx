import { useEffect, useEffectEvent, useState, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import ScoreHeader from "../components/layout/ScoreHeader"
import PageShell from "../components/layout/PageShell"
import PlayersTab from "../components/jbl/PlayersTab"
import ArchiveTab from "../components/jbl/ArchiveTab"
import DraftTab from "../components/jbl/DraftTab"
import LeadersTab from "../components/jbl/LeadersTab"
import NewsTab from "../components/jbl/NewsTab"
import PlayoffsTab from "../components/jbl/PlayoffsTab"
import StandingsTab from "../components/jbl/StandingsTab"
import TodayGamesTab from "../components/jbl/TodayGamesTab"
import TeamIdentityTab from "../components/jbl/TeamIdentityTab"
import YouTubeTab from "../components/jbl/YouTubeTab"
import { jblThemeStyle } from "../components/jbl/teamTheme"
import { getJblSeasonOverview, JBL_SEASONS, jblTeamDivision, jblTeamSlug, type JblSeasonOverview } from "../api/jbl"
import SeasonPicker from "../components/layout/SeasonPicker"
import { useJblSeason } from "../hooks/useJblSeason"
import { useKeepJblSeason } from "../hooks/useKeepJblSeason"
import { ALL_TEAMS, DIVISIONS } from "../sim/jblSeason"
import LeagueIntro, { type LeagueIntroTab } from "../components/layout/LeagueIntro"
import { JBL_TABS, leagueTabs, parseView, type JblView } from "../config/leagueTabs"

export default function JBLPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get("view")
  const initialView = parseView(JBL_TABS, requestedView)
  const initialTeamName = searchParams.get("team") ?? ""
  const [activeView, setActiveView] = useState<JblView>(initialView)
  const [selectedTeamName, setSelectedTeamName] = useState(initialTeamName)
  const { season, current, setSeason } = useJblSeason()
  const keepSeason = useKeepJblSeason()
  const [overview, setOverview] = useState<{ season: number; data: JblSeasonOverview } | null>(null)
  const seasonData = overview && overview.season === season ? overview.data : null

  useEffect(() => {
    if (season === null) return
    getJblSeasonOverview(season).then((data) => setOverview({ season, data })).catch(() => {})
  }, [season])

  const teamUrl = (name: string) => keepSeason(`/jbl/teams/${jblTeamSlug(name)}`)
  const openTeamOverview = useEffectEvent((name: string) => navigate(teamUrl(name), { replace: true }))

  useEffect(() => {
    if (activeView === "team" && selectedTeamName) openTeamOverview(selectedTeamName)
  }, [activeView, selectedTeamName])

  const handleChangeTeam = (name: string) => {
    setSelectedTeamName(name)
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      if (name) next.set("team", name)
      else next.delete("team")
      next.set("view", activeView)
      return next
    })
  }

  const handleChangeView = (view: string) => {
    const nextView = view as JblView
    if (nextView === "team") {
      if (selectedTeamName) {
        navigate(teamUrl(selectedTeamName))
        return
      }
      setActiveView("team")
      return
    }

    setActiveView(nextView)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set("view", nextView)
      return next
    })
  }

  // These tabs have nothing to show until games have been played
  const needsGames = ["players", "standings", "leaders", "playoffs", "archive"].includes(activeView)
  const team = selectedTeamName || undefined

  const content = () => {
    if (activeView === "team") {
      return (
        <LeagueIntro
          label="JBL"
          title="A fictional pro league, played by simulation"
          lead={`JBL has ${ALL_TEAMS.length} teams in three divisions: North, Mid and South. Its games are simulated, not real, so every score, standing and news story here comes from the simulation. Stats use the same scale as MLB.`}
          facts={[`${ALL_TEAMS.length} teams`, `${Object.keys(DIVISIONS).length} divisions`, "Simulated games"]}
          tabs={JBL_INTRO_TABS}
          onOpenTab={handleChangeView}
        />
      )
    }
    if (activeView === "identity") {
      return selectedTeamName ? (
        <TeamIdentityTab teamName={selectedTeamName} division={jblTeamDivision(selectedTeamName)} />
      ) : (
        <Notice>Select a team from the header to view Team Identity.</Notice>
      )
    }
    if (activeView === "youtube") return <YouTubeTab />
    if (season === null || current === null || !seasonData) {
      return <div className="p-4 text-sm text-gray-500">Loading...</div>
    }
    const isCurrent = season === current
    if (activeView === "draft") {
      return <DraftTab key={season} season={isCurrent ? undefined : season} selectedTeamName={team} />
    }
    if (activeView === "news") {
      return <NewsTab key={season} season={season} played={seasonData.played} isCurrent={isCurrent} selectedTeamName={team} />
    }
    if (activeView === "today" ? !seasonData.published : needsGames && !seasonData.played) {
      return <Notice>No games have been played in {season} yet.</Notice>
    }
    switch (activeView) {
      case "today":
        return <TodayGamesTab key={season} season={season} current={current} openingDay={seasonData.openingDay} selectedTeamName={team} />
      case "standings":
        return <StandingsTab key={season} season={season} selectedTeamId={team && jblTeamSlug(team)} />
      case "playoffs":
        return <PlayoffsTab key={season} season={season} />
      case "leaders":
        return <LeadersTab key={season} season={season} />
      case "archive":
        return <ArchiveTab key={season} season={season} />
      case "players":
        return <PlayersTab key={season} season={season} selectedTeamName={team} />
    }
  }

  return (
    <PageShell
      variant="mlb"
      style={jblThemeStyle(selectedTeamName)}
      headerProps={{
        teamName: selectedTeamName,
        teams: TEAM_NAMES,
        onChangeTeam: handleChangeTeam,
        placeholder: "Select a JBL team...",
        seasonControl: season !== null && current !== null && (
          <SeasonPicker season={season} seasons={JBL_SEASONS} current={current} onChange={setSeason} />
        ),
      }}
      activeView={activeView}
      onChangeView={handleChangeView}
      tabs={leagueTabs(JBL_TABS)}
    >
        {activeView !== "team" && activeView !== "players" && activeView !== "identity" && activeView !== "youtube" && (
          <ScoreHeader
            className="mb-4 rounded-2xl"
            eyebrow={<>JBL{season ? ` · ${season} Season` : ""}</>}
            title={JBL_TABS.find((tab) => tab.view === activeView)?.label}
          />
        )}
      {content()}
    </PageShell>
  )
}

const JBL_INTRO_TABS: readonly LeagueIntroTab[] = [
  { view: "players", label: "Players", text: "Rosters and player stats for the season." },
  { view: "today", label: "Today's Games", text: "Scores and the schedule for each day of the season." },
  { view: "news", label: "News", text: "Stories built from the schedule, standings, streaks and playoffs." },
  { view: "standings", label: "Standings", text: "Division standings and team records." },
  { view: "leaders", label: "Leaders", text: "Who leads the league in batting and pitching." },
  { view: "playoffs", label: "Playoffs", text: "The postseason bracket and results." },
  { view: "draft", label: "Draft", text: "Draft picks, roster moves and retirements." },
  { view: "archive", label: "Archive", text: "Past seasons with their results and postseason." },
  { view: "identity", label: "Team Identity", text: "A profile for each team. Select a team first." },
  { view: "youtube", label: "YouTube", text: "Video highlights from JBL games." },
]

const TEAM_NAMES = [...ALL_TEAMS].sort((a, b) => a.localeCompare(b))

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-gray-500">{children}</p>
    </div>
  )
}

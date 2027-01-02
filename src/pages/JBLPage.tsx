import { useEffect, useEffectEvent, useState, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import LeagueHeading from "../components/jbl/LeagueHeading"
import PageShell from "../components/layout/PageShell"
import PlayersTab from "../components/jbl/PlayersTab"
import BusinessTab from "../components/jbl/BusinessTab"
import CompaniesTab from "../components/jbl/CompaniesTab"
import ArchiveTab from "../components/jbl/ArchiveTab"
import DraftTab from "../components/jbl/DraftTab"
import LeadersTab from "../components/jbl/LeadersTab"
import NewsTab from "../components/jbl/NewsTab"
import PlayoffsTab from "../components/jbl/PlayoffsTab"
import StandingsTab from "../components/jbl/StandingsTab"
import TodayGamesTab from "../components/jbl/TodayGamesTab"
import TeamIdentityTab from "../components/jbl/TeamIdentityTab"
import HistoryTab from "../components/jbl/HistoryTab"
import YouTubeTab from "../components/jbl/YouTubeTab"
import { jblThemeStyle } from "../components/jbl/teamTheme"
import { getJblSeasonOverview, JBL_SEASONS, jblTeamSlug, type JblSeasonOverview } from "../api/jbl"
import SeasonPicker from "../components/layout/SeasonPicker"
import { useJblSeason } from "../hooks/useJblSeason"
import { useKeepJblSeason } from "../hooks/useKeepJblSeason"
import { ALL_TEAMS } from "../sim/jblSeason"
import { TeamDirectory } from "../components/jbl/TeamProfile"
import { JBL_TABS, leagueTabs, parseView, type JblView } from "../config/leagueTabs"

export default function JBLPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get("view")
  const activeView = parseView(JBL_TABS, requestedView)
  const selectedTeamName = searchParams.get("team") ?? ""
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
    if (nextView === "team" && selectedTeamName) {
      navigate(teamUrl(selectedTeamName))
      return
    }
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
        <div className="mx-auto max-w-7xl space-y-5">
          <TeamDirectory />
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-2xl">Explore the league</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {JBL_INTRO_TABS.map(tab => (
                <button key={tab.view} className="rounded-lg bg-slate-50 p-3 text-left hover:bg-slate-100" onClick={() => handleChangeView(tab.view)}>
                  <span className="display-type text-lg">{tab.label} →</span>
                  <span className="block text-xs text-slate-600">{tab.text}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )
    }
    if (activeView === "identity") {
      return <TeamIdentityTab teamName={selectedTeamName} season={season} />
    }
    if (activeView === "youtube") return <YouTubeTab />
    if (activeView === "history") return <HistoryTab selectedTeamName={selectedTeamName || undefined} />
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
      case "business":
        return <BusinessTab key={season} season={season} selectedTeamName={team} />
      case "companies":
        return <CompaniesTab key={season} season={season} />
      case "players":
        return <PlayersTab key={season} season={season} selectedTeamName={team} />
    }
  }

  return (
    <PageShell
      variant="jbl"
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
      <div className="jbl-content mx-auto max-w-[1500px]">
        <LeagueHeading view={activeView} team={team} season={season} />
        {content()}
      </div>
    </PageShell>
  )
}

const JBL_INTRO_TABS: readonly { view: JblView; label: string; text: string }[] = [
  { view: "players", label: "Players", text: "Rosters and player stats for the season." },
  { view: "today", label: "Today's Games", text: "Scores and the schedule for each day of the season." },
  { view: "news", label: "News", text: "Releases, signings, standings, streaks and playoffs." },
  { view: "standings", label: "Standings", text: "Division standings and team records." },
  { view: "leaders", label: "Leaders", text: "Who leads the league in batting and pitching." },
  { view: "playoffs", label: "Playoffs", text: "The postseason bracket and results." },
  { view: "draft", label: "Draft", text: "Draft picks, roster moves and retirements." },
  { view: "business", label: "Business", text: "Crowds, ticket prices, sponsor deals and club finances." },
  { view: "companies", label: "Companies", text: "Sponsor websites, products and yearly results." },
  { view: "archive", label: "Archive", text: "Past seasons with their results and postseason." },
  { view: "identity", label: "Team Identity", text: "Club philosophies, game plans and roster priorities." },
  { view: "youtube", label: "YouTube", text: "Video highlights from JBL games." },
  { view: "history", label: "History", text: "Club records, past seasons and rivalries." },
]

const TEAM_NAMES = [...ALL_TEAMS].sort((a, b) => a.localeCompare(b))

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-gray-500">{children}</p>
    </div>
  )
}

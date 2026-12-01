import { useMemo } from "react"
import PageShell from "../components/layout/PageShell"
import MyTeamPage from "../components/team/MyTeamPage"
import type { TabItem } from "../components/layout/TopTabs"

import MyStatsPage from "../components/player/MyStatsPage"
import MyPitchingStatsPage from "../components/player/MyPitchingStatsPage"
import RecordGameTab from "../components/record/RecordGameTab"
import MyPlayerTab from "../components/player/MyPlayerTab"
import TeamManagerDashboard from "../components/team/TeamManagerDashboard"
import TeamSetupPage from "../components/team/TeamSetupPage"
import SeasonArchive from "../components/archive/SeasonArchive"
import { JUNKS_THEME_STYLE } from "../utils/teamTheme"
import Sidebar from "../components/layout/Sidebar"

import { useGameStats } from "../hooks/useGameStats"
import { useStatsPageLoader, type StatsView } from "../hooks/useStatsPageLoader"

import type { DisplayStat } from "../types"

export default function StatsPage() {
  const {
    teams,
    players,
    activeTeamId,
    activePlayerId,
    setActivePlayerId,
    savedEntriesByPlayer,
    pitchingEntriesByPlayer,
    mode,
    setMode,
    userRole,
    accessStatus,
    view,
    setView,
    setupSeasonYear,
    setupActivePlayerId,
    setSetupActivePlayerId,
    isLoading,
    errorMessage,
    activeTeam,
    activePlayer,
    useJunksTheme,
    savedEntries,
    allTeamEntries,
    handleChangeTeam,
    handleSetupChangeSeason,
    handleSetupAddPlayer,
    handleSetupUpdatePlayer,
    handleSetupDeletePlayer,
  } = useStatsPageLoader()

  /* -------------------- stats -------------------- */

  const savedStatLines = useMemo(
    () => savedEntries.map((entry) => entry.statLine),
    [savedEntries]
  )

  const { kpi } = useGameStats(savedStatLines)

  const calculatedStats: DisplayStat[] = [
    { label: "AVG", value: kpi.avg },
    { label: "OBP", value: kpi.obp },
    { label: "OPS", value: kpi.ops },
    { label: "BB/K", value: kpi.bbPerK },
    { label: "HR", value: String(kpi.hr) },
    { label: "RBI", value: String(kpi.rbi) },
    { label: "HBP", value: String(kpi.hbp) },
    { label: "SB", value: String(kpi.sb) },
    { label: "CS", value: String(kpi.cs) },
    { label: "SB%", value: kpi.sbPct },
  ]

  const tabs: TabItem[] = useMemo(() => {
    if (userRole === "manager") {
      return [
        { label: "My Stats", view: "stats" },
        { label: "Team Stats", view: "myteam" },
        { label: "Record Game", view: "record" },
        { label: "Team Setup", view: "setup" },
        { label: "Team Manager", view: "manager" },
        { label: "Archive", view: "archive" },
      ]
    }
    if (userRole === "recorder") {
      return [
        { label: "My Stats", view: "stats" },
        { label: "My Team", view: "myteam" },
        { label: "Record Game", view: "record" },
        { label: "Archive", view: "archive" },
      ]
    }
    return [
      { label: "My Stats", view: "stats" },
      ...(userRole === "player" ? [{ label: "My Page", view: "player" }] : []),
      { label: "My Team", view: "myteam" },
      { label: "Archive", view: "archive" },
    ]
  }, [userRole])

  const canRecord = userRole === "recorder" || userRole === "manager"
  // The record tab loads its own data (and works from its offline cache), so it
  // must not wait for this page. It redirects or explains when access is missing.
  const showRecord = view === "record" && (isLoading || Boolean(errorMessage) || canRecord)

  /* -------------------- UI -------------------- */

  return (
    <PageShell
      variant={useJunksTheme ? "team" : "default"}
      style={useJunksTheme ? JUNKS_THEME_STYLE : undefined}
      headerProps={{
        teamName: activeTeam?.name ?? "No Team",
        teams: teams.map((team) => team.name),
        onChangeTeam: (teamName) => {
          const team = teams.find((t) => t.name === teamName)
          if (team) handleChangeTeam(team.id)
        },
        accessRole: userRole,
        showAwaitingAccessLink: accessStatus === "awaiting",
      }}
      activeView={view}
      onChangeView={(nextView) => setView(nextView as StatsView)}
      tabs={tabs}
      contentClassName="mx-auto flex w-full max-w-screen-2xl flex-1 flex-col items-stretch gap-3 p-3 lg:flex-row lg:items-start lg:p-4"
    >
      {showRecord ? (
        <RecordGameTab />
      ) : isLoading ? (
        <div>Loading...</div>
      ) : view === "archive" ? (
        <SeasonArchive key={activeTeam?.id} team={activeTeam} />
      ) : errorMessage ? (
        <div className="text-red-600">{errorMessage}</div>
      ) : view === "player" && userRole ? (
        <MyPlayerTab />
      ) : view === "manager" && canRecord ? (
        <TeamManagerDashboard
          team={activeTeam}
          players={players}
          savedEntriesByPlayer={savedEntriesByPlayer}
          pitchingEntriesByPlayer={pitchingEntriesByPlayer}
        />
      ) : view === "setup" && activeTeam ? (
        <TeamSetupPage
          teams={teams}
          activeTeamId={activeTeamId}
          setActiveTeamId={() => {}}
          teamName={activeTeam.name}
          seasonYear={setupSeasonYear}
          players={players}
          activePlayerId={setupActivePlayerId || activePlayerId}
          setActivePlayerId={setSetupActivePlayerId}
          savedEntriesByPlayer={savedEntriesByPlayer}
          onAddTeam={() => {}}
          onUpdateTeamName={() => {}}
          onArchiveTeam={() => {}}
          onAddPlayer={handleSetupAddPlayer}
          onUpdatePlayer={handleSetupUpdatePlayer}
          onDeletePlayer={handleSetupDeletePlayer}
          onChangeSeason={handleSetupChangeSeason}
          hideTeamManagement={true}
        />
      ) : view === "myteam" ? (
        <MyTeamPage
          team={activeTeam}
          players={players}
          savedEntriesByPlayer={savedEntriesByPlayer}
          pitchingEntriesByPlayer={pitchingEntriesByPlayer}
        />
      ) : activePlayer ? (
        <>
          <Sidebar
            players={players}
            activePlayerId={activePlayer.id}
            setActivePlayerId={setActivePlayerId}
            savedEntriesByPlayer={savedEntriesByPlayer}
            pitchingEntriesByPlayer={pitchingEntriesByPlayer}
            mode={mode}
          />

          <div className="min-w-0 flex-1">
            {mode === "batting" ? (
              <MyStatsPage
                activePlayer={activePlayer}
                calculatedStats={calculatedStats}
                savedEntries={savedEntries}
                pitchingEntries={pitchingEntriesByPlayer[activePlayer.id] ?? []}
                teamSavedEntries={allTeamEntries}
                seasonYear={activeTeam?.currentSeasonYear ?? 0}
                league={activeTeam?.league ?? null}
                mode={mode}
                onModeChange={setMode}
              />
            ) : (
              <MyPitchingStatsPage
                activePlayer={activePlayer}
                entries={pitchingEntriesByPlayer[activePlayer.id] ?? []}
                teamEntries={Object.values(pitchingEntriesByPlayer).flat()}
                battingEntries={savedEntries}
                league={activeTeam?.league ?? null}
                mode={mode}
                onModeChange={setMode}
              />
            )}
          </div>
        </>
      ) : (
        <div>No player found</div>
      )}
    </PageShell>
  )
}

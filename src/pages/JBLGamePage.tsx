import { useEffect, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import PageShell from "../components/layout/PageShell"
import GameDetails from "../components/jbl/GameDetails"
import { getJblGameById, JBL_SEASONS, jblGameSeason, jblTeamSlug } from "../api/jbl"
import SeasonPicker from "../components/layout/SeasonPicker"
import { useJblSeason } from "../hooks/useJblSeason"
import { ALL_TEAMS } from "../sim/jblSeason"
import { jblThemeStyle } from "../components/jbl/teamTheme"
import { normalizeGame } from "../components/jbl/stats"
import type { GameData } from "../components/jbl/types"
import { JBL_TABS, leagueTabs } from "../config/leagueTabs"

export default function JBLGamePage() {
  const { gameId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const selectedTeamName = searchParams.get("team") ?? ""
  const selectedDate = searchParams.get("date")

  const { season: chosenSeason, current } = useJblSeason()
  // A game belongs to the season in its id, whatever the URL says
  const season = (gameId && jblGameSeason(gameId)) || chosenSeason
  const seasonQuery = season !== null && season !== current ? `&season=${season}` : ""
  const [game, setGame] = useState<GameData | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!gameId) return
    let cancelled = false

    const loadGame = () => {
      setLoading(true)
      // Development only: /jbl/games/debug replays the one game in public/debug/game.json
      // (made by scripts/make-debug-game.mjs). Nothing of it is published.
      const request = import.meta.env.DEV && gameId === "debug"
        ? fetch("/debug/game.json", { cache: "no-store" })
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error("no debug game"))))
            .then((game) => ({ game }))
        : getJblGameById(gameId)
      request
        .then((result) => {
          if (cancelled) return
          if (!result) {
            setError("Game not found.")
            return
          }
          setGame(normalizeGame(result.game))
        })
        .catch(() => {
          if (!cancelled) setError("Failed to load this JBL game.")
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    loadGame()
    return () => {
      cancelled = true
    }
  }, [gameId])

  const teamQuery = selectedTeamName ? `team=${encodeURIComponent(selectedTeamName)}&` : ""
  const todayHref = `/jbl?${teamQuery}view=today${selectedDate ? `&date=${selectedDate}` : ""}`
  const teamOverviewHref = selectedTeamName
    ? `/jbl/teams/${jblTeamSlug(selectedTeamName)}`
    : `/jbl?${teamQuery}view=players`

  return (
    <PageShell
      variant="mlb"
      style={jblThemeStyle(selectedTeamName)}
      contentClassName="mx-auto w-full max-w-[1920px] flex-1 px-3 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-2"
      headerProps={{
        teamName: selectedTeamName,
        teams: [...ALL_TEAMS].sort((a, b) => a.localeCompare(b)),
        seasonControl: season !== null && current !== null && (
          <SeasonPicker
            season={season}
            seasons={JBL_SEASONS}
            current={current}
            onChange={(next) => navigate(`/jbl?${teamQuery}view=today${next === current ? "" : `&season=${next}`}`)}
          />
        ),
        onChangeTeam: (name) => {
          navigate(`/jbl?team=${encodeURIComponent(name)}&view=today${seasonQuery}`)
        },
        placeholder: "Select a JBL team...",
      }}
      activeView="today"
      onChangeView={() => {}}
      tabs={leagueTabs(JBL_TABS, (view) => {
        // The team page path has no query of its own, the other links do
        if (view === "team") {
          return selectedTeamName ? `${teamOverviewHref}${seasonQuery.replace("&", "?")}` : `${teamOverviewHref}${seasonQuery}`
        }
        return `${view === "today" ? todayHref : `/jbl?${teamQuery}view=${view}`}${seasonQuery}`
      })}
    >
      {loading && <div className="p-4 text-sm text-gray-500">Loading game data...</div>}
      {!loading && error && (
        <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">{error}</div>
      )}
      {!loading && !error && game && <GameDetails game={game} isVisible />}
    </PageShell>
  )
}

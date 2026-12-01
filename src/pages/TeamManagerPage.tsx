import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../api/supabase-client"
import { withAvatarCacheBust } from "../utils/avatar"
import {
  fetchPlayers,
  fetchPlayersByTeam,
  fetchPitchingEntriesByPlayer,
  fetchSavedEntriesByPlayer,
  fetchTeamById,
  fetchUserAccessByEmail,
} from "../api/supabase-api"
import { mapPlayerRow } from "../api/players"
import { mapTeamRow } from "../api/teams"
import TeamManagerDashboard from "../components/team/TeamManagerDashboard"
import type { Player, SavedBattingGameEntry, SavedPitchingGameEntry, Team } from "../types"

export default function TeamManagerPage() {
  const navigate = useNavigate()
  const [team, setTeam] = useState<Team | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [entriesByPlayer, setEntriesByPlayer] = useState<Record<string, SavedBattingGameEntry[]>>({})
  const [pitchingEntriesByPlayer, setPitchingEntriesByPlayer] = useState<Record<string, SavedPitchingGameEntry[]>>({})
  const [avatarUrl, setAvatarUrl] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [debugMessage, setDebugMessage] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true)
        setErrorMessage("")
        setDebugMessage("")

        const { data } = await supabase.auth.getUser()
        const email = data.user?.email?.trim().toLowerCase()

        if (!email) { navigate("/login", { replace: true }); return }
        if (!data.user) return

        setDebugMessage(`Signed in as ${email}`)

        const { data: profile } = await supabase
          .from("profiles").select("avatar_url").eq("id", data.user.id).maybeSingle()
        setAvatarUrl(profile?.avatar_url ? withAvatarCacheBust(profile.avatar_url) : "")

        if (email === "admin@jojistats.com") { navigate("/admin", { replace: true }); return }

        const access = await fetchUserAccessByEmail(email)
        if (!access) { setErrorMessage("No User Access has been assigned."); return }
        if (access.role !== "manager" && access.role !== "recorder") {
          setErrorMessage(`This account has ${access.role} access, not Team Manager access.`)
          return
        }
        setDebugMessage(`Access found: ${access.role}, team ${access.team_id}`)

        const teamRow = await fetchTeamById(Number(access.team_id))
        const nextTeam = mapTeamRow(teamRow)
        setDebugMessage(`Team loaded: ${nextTeam.name}`)

        let playerRows = await fetchPlayers(Number(nextTeam.id), nextTeam.currentSeasonYear)
        if (playerRows.length === 0) playerRows = await fetchPlayersByTeam(Number(nextTeam.id))
        setDebugMessage(`Players loaded: ${playerRows.length}`)

        setTeam(nextTeam)
        setPlayers(
          playerRows.map(mapPlayerRow).filter((p) => !p.isArchived).sort((a, b) => (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999))
        )
        try {
          const [battingEntries, pitchingEntries] = await Promise.all([
            fetchSavedEntriesByPlayer(Number(nextTeam.id), nextTeam.currentSeasonYear),
            fetchPitchingEntriesByPlayer(Number(nextTeam.id), nextTeam.currentSeasonYear),
          ])
          setEntriesByPlayer(battingEntries)
          setPitchingEntriesByPlayer(pitchingEntries)
        } catch (statsError) {
          console.error(statsError)
          setDebugMessage(statsError instanceof Error ? `Players loaded, stats unavailable: ${statsError.message}` : "Players loaded, stats unavailable.")
          setEntriesByPlayer({})
          setPitchingEntriesByPlayer({})
        }
      } catch (error) {
        console.error(error)
        setErrorMessage(error instanceof Error ? `Failed to load manager page: ${error.message}` : "Failed to load manager page.")
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [navigate])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex flex-1 flex-col bg-[#f7f8f3]">
      <header className="border-b border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/stats" className="flex min-w-0 items-center gap-2.5">
            <img src="/logo.png" alt="JojiStats logo" className="h-10 w-10 shrink-0 rounded-full object-cover sm:h-11 sm:w-11" />
            <span className="block truncate text-xl font-extrabold uppercase tracking-tight text-green-900 sm:text-3xl">JojiStats</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/stats" className="rounded-lg border border-green-900 px-3 py-2 text-sm font-semibold text-green-900 transition-colors hover:bg-green-50">Stats</Link>
            <Link to="/record-game" className="rounded-lg border border-green-900 px-3 py-2 text-sm font-semibold text-green-900 transition-colors hover:bg-green-50">Record Game</Link>
            <button type="button" onClick={handleLogout} className="rounded-lg bg-green-900 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-800">Logout</button>
            <button type="button" onClick={() => navigate("/profile")} className="h-10 w-10 overflow-hidden rounded-full border border-gray-200" aria-label="Open profile">
              <img src={avatarUrl || "/logo.png"} alt="avatar" className="h-full w-full object-cover" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {isLoading ? (
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-green-900 border-t-transparent" />
            Loading...
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl bg-white p-6 text-sm shadow-sm">
            <p className="text-red-700">{errorMessage}</p>
            {debugMessage && <p className="mt-3 text-sm text-gray-500">{debugMessage}</p>}
          </div>
        ) : (
          <TeamManagerDashboard
            team={team}
            players={players}
            savedEntriesByPlayer={entriesByPlayer}
            pitchingEntriesByPlayer={pitchingEntriesByPlayer}
          />
        )}
      </main>
    </div>
  )
}

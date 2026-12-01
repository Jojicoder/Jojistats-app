import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "../../api/supabase-client"
import {
  fetchGamesBySeason,
  fetchPlayers,
  fetchPitchingEntriesByPlayer,
  fetchSavedEntriesByPlayer,
  fetchTeamById,
  fetchUserAccessByEmail,
} from "../../api/supabase-api"
import { mapPlayerRow } from "../../api/players"
import RecordGamePage from "./RecordGamePage"
import {
  withLoadTimeout,
  readOfflineCache,
  writeOfflineCache,
} from "../../hooks/useOfflineGameCache"
import type { TeamSnapshot } from "../../hooks/useOfflineGameCache"
import { useGameRecordCRUD } from "../../hooks/useGameRecordCRUD"
import { useStandardDraft } from "../../hooks/useStandardDraft"
import { useOnGamesSynced } from "../../hooks/useOnGamesSynced"
import { enqueueOfflineGame } from "../../utils/offlineQueue"

import type {
  Player,
  DraftGameMeta,
  BattingEntryData,
  SavedBattingGameEntry,
  SavedPitchingGameEntry,
  PitchingEntryData,
} from "../../types"
import type { GameRow } from "../../api/supabase-api"
import { OpponentNamesContext } from "./OpponentNamesContext"
import { useOpponentNames } from "../../hooks/useOpponentNames"

function getPreferredPlayer(players: Player[], preferredPlayerId?: string) {
  return (preferredPlayerId && players.find((p) => p.id === preferredPlayerId)) || players[0] || null
}

const emptyBattingEntry: BattingEntryData = {
  AB: 0, H: 0, doubles: 0, triples: 0, HR: 0, RBI: 0,
  BB: 0, HBP: 0, SF: 0, SO: 0, SB: 0, CS: 0, note: "",
}
const emptyPitchingEntry: PitchingEntryData = {
  inningsPitchedOuts: 0, hitsAllowed: 0, runsAllowed: 0, earnedRuns: 0,
  walks: 0, hitBatters: 0, strikeouts: 0, homeRunsAllowed: 0, note: "",
}

function getNextMatchNumber(games: GameRow[]) {
  return games.reduce((max, game) => Math.max(max, Number(game.match_number) || 0), 0) + 1
}

export default function RecordGameTab() {
  const navigate = useNavigate()

  const [isLoading, setIsLoading] = useState(true)
  const [accessError, setAccessError] = useState("")
  const [saveError, setSaveError] = useState("")
  const [saveSuccess, setSaveSuccess] = useState("")
  const [activePlayer, setActivePlayer] = useState<Player | null>(null)
  const [allPlayers, setAllPlayers] = useState<Player[]>([])
  const [teamName, setTeamName] = useState("")
  const [teamId, setTeamId] = useState<number | null>(null)
  const [seasonYear, setSeasonYear] = useState(new Date().getFullYear())
  const [gameMeta, setGameMeta] = useState<DraftGameMeta>({ date: "", opponent: "", location: "", seasonYear: new Date().getFullYear(), matchNumber: 1 })
  const [currentEntry, setCurrentEntry] = useState<BattingEntryData>(emptyBattingEntry)
  const [savedEntriesByPlayer, setSavedEntriesByPlayer] = useState<Record<string, SavedBattingGameEntry[]>>({})
  const [pitchingEntriesByPlayer, setPitchingEntriesByPlayer] = useState<Record<string, SavedPitchingGameEntry[]>>({})
  const [seasonGames, setSeasonGames] = useState<GameRow[]>([])
  const [editingSavedEntryId, setEditingSavedEntryId] = useState<string | null>(null)
  const [editingSavedEntry, setEditingSavedEntry] = useState<SavedBattingGameEntry | null>(null)
  const [preEditSnapshot, setPreEditSnapshot] = useState<{ gameMeta: DraftGameMeta; currentEntry: BattingEntryData } | null>(null)
  const [editingSavedPitchingEntry, setEditingSavedPitchingEntry] = useState<SavedPitchingGameEntry | null>(null)
  const [recordMode, setRecordMode] = useState<"batting" | "pitching">("batting")
  const [pitchingEntry, setPitchingEntry] = useState<PitchingEntryData>(emptyPitchingEntry)

  const teamSavedEntries = useMemo(() => Object.values(savedEntriesByPlayer).flat(), [savedEntriesByPlayer])
  const teamSavedPitchingEntries = useMemo(() => Object.values(pitchingEntriesByPlayer).flat(), [pitchingEntriesByPlayer])
  const opponentNames = useOpponentNames(teamId, seasonGames)
  const savedEntries = useMemo(
    () => (activePlayer ? savedEntriesByPlayer[activePlayer.id] : undefined) ?? [],
    [activePlayer, savedEntriesByPlayer]
  )
  const savedPitchingEntries = useMemo(
    () => (activePlayer ? pitchingEntriesByPlayer[activePlayer.id] : undefined) ?? [],
    [activePlayer, pitchingEntriesByPlayer]
  )

  const clearDraft = useStandardDraft({
    storageKey: teamId == null ? null : `standard-draft-${teamId}-${seasonYear}`,
    draft: { gameMeta, currentEntry, pitchingEntry, recordMode, activePlayerId: activePlayer?.id ?? "" },
    isEditing: editingSavedEntryId !== null || editingSavedPitchingEntry !== null,
    onRestore: (draft) => {
      if (draft.gameMeta) setGameMeta(draft.gameMeta)
      if (draft.currentEntry) setCurrentEntry(draft.currentEntry)
      if (draft.pitchingEntry) setPitchingEntry(draft.pitchingEntry)
      if (draft.recordMode) setRecordMode(draft.recordMode)
      const player = allPlayers.find((p) => p.id === draft.activePlayerId)
      if (player) setActivePlayer(player)
    },
  })

  const crudHandlers = useGameRecordCRUD({
    activePlayer,
    allPlayers,
    teamId,
    seasonYear,
    gameMeta,
    currentEntry,
    pitchingEntry,
    editingSavedEntry,
    editingSavedEntryId,
    editingSavedPitchingEntry,
    preEditSnapshot,
    seasonGames,
    setSaveError,
    setSaveSuccess,
    setCurrentEntry,
    setPitchingEntry,
    setSavedEntriesByPlayer,
    setPitchingEntriesByPlayer,
    setSeasonGames,
    setGameMeta,
    setEditingSavedEntryId,
    setEditingSavedEntry,
    setEditingSavedPitchingEntry,
    setPreEditSnapshot,
    setRecordMode,
    enqueueOfflineGame,
    clearDraft,
  })

  const applyTeamShell = useCallback((team: TeamSnapshot, mappedPlayers: Player[], firstPlayer: Player) => {
    setTeamName(team.name)
    setTeamId(team.id)
    setSeasonYear(team.current_season_year)
    setAllPlayers(mappedPlayers)
    setActivePlayer(firstPlayer)
    setGameMeta((prev) => ({ ...prev, seasonYear: team.current_season_year }))
  }, [])

  const loadSeasonDataInBackground = useCallback((team: TeamSnapshot, mappedPlayers: Player[], firstPlayer: Player) => {
    withLoadTimeout(
      Promise.all([
        fetchSavedEntriesByPlayer(team.id, team.current_season_year),
        fetchPitchingEntriesByPlayer(team.id, team.current_season_year),
        fetchGamesBySeason(team.id, team.current_season_year),
      ]),
      "Game data load"
    )
      .then(([entries, pitchingEntries, games]) => {
        setSavedEntriesByPlayer(entries)
        setPitchingEntriesByPlayer(pitchingEntries)
        setSeasonGames(games)
        setGameMeta((prev) => ({ ...prev, seasonYear: team.current_season_year, matchNumber: getNextMatchNumber(games) }))
        writeOfflineCache({ team, players: mappedPlayers, savedEntriesByPlayer: entries, preferredPlayerId: firstPlayer.id })
      })
      .catch((error) => {
        console.error(error)
        setSaveError(error instanceof Error ? error.message : "Saved game data could not be loaded.")
      })
  }, [])

  const loadTeam = useCallback(async (team: TeamSnapshot, preferredPlayerId?: string) => {
    const playerRows = await withLoadTimeout(fetchPlayers(team.id, team.current_season_year), "Players load")
    const mapped = playerRows.map(mapPlayerRow).filter((p) => !p.isArchived)
    const first = getPreferredPlayer(mapped, preferredPlayerId)
    if (!first) { setAccessError("No players found for this season."); return }
    applyTeamShell(team, mapped, first)
    loadSeasonDataInBackground(team, mapped, first)
  }, [applyTeamShell, loadSeasonDataInBackground])

  useEffect(() => {
    const checkUser = async () => {
      try {
        if (!navigator.onLine) {
          const { data: sessionData } = await supabase.auth.getSession()
          if (!sessionData.session) { navigate("/login", { replace: true }); return }
          const cached = readOfflineCache()
          if (!cached) { setAccessError("You're offline and no local cache was found. Please launch the app online first."); return }
          const first = getPreferredPlayer(cached.players, cached.preferredPlayerId)
          if (!first) { setAccessError("No player data found in cache."); return }
          applyTeamShell(cached.team, cached.players, first)
          setSavedEntriesByPlayer(cached.savedEntriesByPlayer)
          return
        }
        const { data } = await withLoadTimeout(supabase.auth.getUser(), "Auth check")
        if (!data.user) { navigate("/login", { replace: true }); return }
        const email = data.user.email?.trim().toLowerCase()
        if (!email) { setAccessError("No email address found for this account."); return }
        if (email === "admin@jojistats.com") { navigate("/admin", { replace: true }); return }
        const access = await withLoadTimeout(fetchUserAccessByEmail(email), "User access load")
        if (!access || (access.role !== "recorder" && access.role !== "manager")) { setAccessError("No GameRecord access has been assigned."); return }
        const team = await withLoadTimeout(fetchTeamById(access.team_id), "Team load")
        await loadTeam(team, String(access.player_id))
      } catch (error) {
        console.error(error)
        setAccessError(error instanceof Error ? `Failed to load: ${error.message}` : "Failed to load GameRecord access.")
      } finally {
        setIsLoading(false)
      }
    }
    checkUser()
  }, [applyTeamShell, loadTeam, navigate])

  useOnGamesSynced(async () => {
    if (teamId == null) return
    try {
      const [batting, pitching, games] = await Promise.all([
        fetchSavedEntriesByPlayer(teamId, seasonYear),
        fetchPitchingEntriesByPlayer(teamId, seasonYear),
        fetchGamesBySeason(teamId, seasonYear),
      ])
      setSavedEntriesByPlayer(batting)
      setPitchingEntriesByPlayer(pitching)
      setSeasonGames(games)
      // A game being edited keeps its own number
      if (!editingSavedEntryId && !editingSavedPitchingEntry) {
        setGameMeta((prev) => ({ ...prev, matchNumber: getNextMatchNumber(games) }))
      }
    } catch (error) {
      console.error(error)
    }
  })

  const handleSelectPlayer = async (player: Player) => {
    if (player.id === activePlayer?.id) return
    setSaveSuccess("")
    setActivePlayer(player)
    // Game info being typed stays; only leave behind the info of an entry being edited
    if (preEditSnapshot) setGameMeta(preEditSnapshot.gameMeta)
    setPreEditSnapshot(null)
    setEditingSavedEntryId(null)
    setEditingSavedEntry(null)
    setEditingSavedPitchingEntry(null)
    setCurrentEntry(emptyBattingEntry)
    setPitchingEntry(emptyPitchingEntry)
    setSaveError("")
    setRecordMode("batting")
    if (teamId == null || !navigator.onLine) return
    const [refreshed, refreshedPitching] = await Promise.all([
      fetchSavedEntriesByPlayer(teamId, seasonYear),
      fetchPitchingEntriesByPlayer(teamId, seasonYear),
    ])
    setSavedEntriesByPlayer(refreshed)
    setPitchingEntriesByPlayer(refreshedPitching)
  }

  if (isLoading) return <div className="w-full p-6 text-gray-600">Checking auth...</div>

  if (accessError || !activePlayer) {
    return (
      <div className="w-full rounded-2xl bg-white p-6 text-gray-700 shadow-sm">
        <p>{accessError || "No GameRecord access has been assigned."}</p>
      </div>
    )
  }

  return (
    <div className="w-full min-w-0">
      {saveSuccess && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800 shadow-lg">
          {saveSuccess}
        </div>
      )}

      <OpponentNamesContext.Provider value={opponentNames}>
        <RecordGamePage
          activePlayer={activePlayer}
          allPlayers={allPlayers}
          onSelectPlayer={handleSelectPlayer}
          currentEntry={currentEntry}
          gameMeta={gameMeta}
          savedEntries={savedEntries}
          savedPitchingEntries={savedPitchingEntries}
          teamSavedEntries={teamSavedEntries}
          teamSavedPitchingEntries={teamSavedPitchingEntries}
          savedGames={seasonGames}
          onGameMetaChange={setGameMeta}
          onEntryChange={setCurrentEntry}
          onSaveGame={crudHandlers.handleSaveGame}
          teamName={teamName}
          seasonYear={activePlayer.seasonYear}
          isEditingSavedEntry={editingSavedEntryId !== null}
          isEditingSavedPitchingEntry={editingSavedPitchingEntry !== null}
          editingSavedEntryId={editingSavedEntryId}
          editingSavedPitchingEntryId={editingSavedPitchingEntry?.id ?? null}
          onStartEditSavedEntry={crudHandlers.handleStartEditSavedEntry}
          onUpdateSavedEntry={crudHandlers.handleUpdateSavedEntry}
          onUpdateSavedGame={crudHandlers.handleSaveGame}
          onUpdateSavedGameMeta={crudHandlers.handleUpdateSavedGameMeta}
          onCancelEditSavedEntry={crudHandlers.handleCancelEditSavedEntry}
          onDeleteSavedEntry={crudHandlers.handleDeleteSavedEntry}
          onDeleteSavedGame={crudHandlers.handleDeleteSavedGame}
          onStartEditSavedPitchingEntry={crudHandlers.handleStartEditSavedPitchingEntry}
          onUpdateSavedPitchingEntry={crudHandlers.handleUpdateSavedPitchingEntry}
          onCancelEditSavedPitchingEntry={crudHandlers.handleCancelEditSavedPitchingEntry}
          onDeleteSavedPitchingEntry={crudHandlers.handleDeleteSavedPitchingEntry}
          editingGamePositions={editingSavedEntry?.gamePositions}
          recordMode={recordMode}
          setRecordMode={setRecordMode}
          pitchingEntry={pitchingEntry}
          onPitchingEntryChange={setPitchingEntry}
          onSavePitchingGame={crudHandlers.handleSavePitchingGame}
          isPitchingSaveDisabled={
            !gameMeta.date.trim() || !gameMeta.opponent.trim() ||
            pitchingEntry.earnedRuns > pitchingEntry.runsAllowed
          }
          saveError={saveError}
          saveSuccess={saveSuccess}
          onClearSaveError={() => setSaveError("")}
          onNewGame={crudHandlers.handleNewGame}
        />
      </OpponentNamesContext.Provider>
    </div>
  )
}

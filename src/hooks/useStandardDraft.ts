import { useEffect, useEffectEvent, useRef } from "react"
import type { BattingEntryData, DraftGameMeta, PitchingEntryData } from "../types"

export type StandardDraft = {
  gameMeta: DraftGameMeta
  currentEntry: BattingEntryData
  pitchingEntry: PitchingEntryData
  recordMode: "batting" | "pitching"
  activePlayerId: string
}

type Input = {
  /** `null` until the team is known. */
  storageKey: string | null
  draft: StandardDraft
  /** Saved entries being edited are not drafts, so nothing is written meanwhile. */
  isEditing: boolean
  onRestore: (draft: Partial<StandardDraft>) => void
}

/** Keeps the unsaved standard-entry form across reloads and tab switches. */
export function useStandardDraft({ storageKey, draft, isEditing, onRestore }: Input) {
  const skipNextSaveRef = useRef(true)
  const { gameMeta, currentEntry, pitchingEntry, recordMode, activePlayerId } = draft

  const restore = useEffectEvent((saved: Partial<StandardDraft>) => onRestore(saved))

  useEffect(() => {
    if (!storageKey) return
    const saved = localStorage.getItem(storageKey)
    if (!saved) return
    try {
      skipNextSaveRef.current = true
      restore(JSON.parse(saved) as Partial<StandardDraft>)
    } catch (error) {
      console.error("Failed to restore standard draft", error)
    }
  }, [storageKey])

  useEffect(() => {
    if (!storageKey) return
    // Skip the run that still holds the values from before the restore
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false
      return
    }
    if (isEditing) return
    localStorage.setItem(
      storageKey,
      JSON.stringify({ gameMeta, currentEntry, pitchingEntry, recordMode, activePlayerId })
    )
  }, [storageKey, gameMeta, currentEntry, pitchingEntry, recordMode, activePlayerId, isEditing])

  return () => {
    if (storageKey) localStorage.removeItem(storageKey)
  }
}

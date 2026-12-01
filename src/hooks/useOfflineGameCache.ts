import type { Player, SavedBattingGameEntry } from "../types"

export const OFFLINE_CACHE_KEY = "jojistats-game-cache"
export const LOAD_TIMEOUT_MS = 15000

export type TeamSnapshot = {
  id: number
  name: string
  current_season_year: number
}

export type OfflineRecordCache = {
  team: TeamSnapshot
  players: Player[]
  savedEntriesByPlayer: Record<string, SavedBattingGameEntry[]>
  preferredPlayerId?: string
}

export function withLoadTimeout<T>(promise: PromiseLike<T>, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(
      () => reject(new Error(`${label} timed out. Please check your connection and try again.`)),
      LOAD_TIMEOUT_MS
    )
    Promise.resolve(promise).then(resolve).catch(reject).finally(() => window.clearTimeout(timeoutId))
  })
}

export function readOfflineCache(): OfflineRecordCache | null {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_CACHE_KEY) ?? "null") as OfflineRecordCache | null
  } catch {
    return null
  }
}

export function writeOfflineCache(cache: OfflineRecordCache): void {
  try {
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(cache))
  } catch { /* storage full - skip */ }
}

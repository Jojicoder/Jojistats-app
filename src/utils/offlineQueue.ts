import { createFullGame, type FullGamePayload } from "../api/games"
import { supabase } from "../api/supabase-client"

/** Games recorded without a connection, waiting to be sent. Kept in localStorage. */

const QUEUE_KEY = "jojistats-game-queue"
const CHANGE_EVENT = "jojistats-queue-change"
export const SYNCED_EVENT = "jojistats-games-synced"

// `id` is missing on games queued by earlier versions of the app
type QueuedGame = { id?: string; payload: FullGamePayload }

export type SyncStatus = {
  pending: number
  isSending: boolean
  /** Why the last attempt left games behind; empty after a clean run. */
  error: string
}

function readQueue(): QueuedGame[] {
  try {
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]")
    return Array.isArray(queue) ? queue : []
  } catch {
    return []
  }
}

let status: SyncStatus = { pending: readQueue().length, isSending: false, error: "" }

function publish(next: Partial<SyncStatus> = {}) {
  status = { ...status, ...next, pending: readQueue().length }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export const getSyncStatus = () => status

export function subscribeSyncStatus(onChange: () => void) {
  // `storage` fires when another browser tab changes the queue
  const onStorage = () => publish()
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}

export function enqueueOfflineGame(payload: FullGamePayload) {
  const queue = [...readQueue(), { id: crypto.randomUUID(), payload }]
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  publish()
}

const keyOf = (game: QueuedGame) => game.id ?? JSON.stringify(game.payload)

/** Re-reads the queue so that games added while sending are not lost. */
function removeFromQueue(sent: QueuedGame) {
  const queue = readQueue()
  const index = queue.findIndex((game) => keyOf(game) === keyOf(sent))
  if (index === -1) return
  queue.splice(index, 1)
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
}

async function sendQueuedGames() {
  if (!navigator.onLine || readQueue().length === 0) return
  // Without a session every insert would be rejected; wait for the next login
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    publish({ error: "Log in to send them." })
    return
  }

  publish({ isSending: true, error: "" })
  let sent = 0
  let error = ""
  // One failing game must not block the others
  for (const game of readQueue()) {
    try {
      await createFullGame(game.payload)
      // Remove right away, so a later failure cannot cause this one to be sent again
      removeFromQueue(game)
      sent += 1
      publish()
    } catch (reason) {
      error = reason instanceof Error ? reason.message : "Sending failed."
    }
  }
  publish({ isSending: false, error })
  if (sent > 0) window.dispatchEvent(new Event(SYNCED_EVENT))
}

let running: Promise<void> | null = null

/** Sends every waiting game. Calls made while sending share the same run. */
export function flushOfflineQueue(): Promise<void> {
  running ??= (async () => {
    try {
      if (navigator.locks) {
        // Only one browser tab sends at a time
        await navigator.locks.request("jojistats-offline-sync", { ifAvailable: true }, async (lock) => {
          if (lock) await sendQueuedGames()
        })
      } else {
        await sendQueuedGames()
      }
    } catch (reason) {
      publish({ isSending: false, error: reason instanceof Error ? reason.message : "Sending failed." })
    } finally {
      running = null
    }
  })()
  return running
}

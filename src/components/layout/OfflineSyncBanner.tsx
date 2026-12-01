import { useEffect, useSyncExternalStore } from "react"
import { supabase } from "../../api/supabase-client"
import { flushOfflineQueue, getSyncStatus, subscribeSyncStatus } from "../../utils/offlineQueue"
import { useIsOnline } from "../../hooks/useIsOnline"

/**
 * Mounted once for the whole app, so queued games are sent from any page: on
 * start-up, after logging in and whenever the connection returns.
 */
export default function OfflineSyncBanner() {
  const isOnline = useIsOnline()
  const { pending, isSending, error } = useSyncExternalStore(subscribeSyncStatus, getSyncStatus)

  useEffect(() => {
    if (isOnline) void flushOfflineQueue()
  }, [isOnline])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Deferred: calling Supabase inside this callback can deadlock
      if (event === "SIGNED_IN") window.setTimeout(() => void flushOfflineQueue(), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (isOnline && pending === 0) return null

  const count = `${pending} game${pending === 1 ? "" : "s"}`
  const message = !isOnline
    ? pending > 0 ? `Offline — ${count} waiting to be sent` : "Offline"
    : isSending
      ? `Sending ${count}…`
      : `${count} not sent yet${error ? ` — ${error}` : ""}`

  return (
    <div role="status" className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-white">
      <span>{message}</span>
      {!isOnline ? (
        <span className="text-xs opacity-80">Games are sent automatically when you are back online</span>
      ) : !isSending && (
        <button type="button" onClick={() => void flushOfflineQueue()} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-amber-700">
          Send now
        </button>
      )}
    </div>
  )
}

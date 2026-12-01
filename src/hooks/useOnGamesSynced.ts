import { useEffect, useEffectEvent } from "react"
import { SYNCED_EVENT } from "../utils/offlineQueue"

/** Runs after queued games reach the server, so screens can reload their data. */
export function useOnGamesSynced(onSynced: () => void) {
  const handle = useEffectEvent(onSynced)
  useEffect(() => {
    const listener = () => handle()
    window.addEventListener(SYNCED_EVENT, listener)
    return () => window.removeEventListener(SYNCED_EVENT, listener)
  }, [])
}

import { useEffect, useState } from "react"
import { supabase } from "../api/supabase-client"

export const AVATAR_UPDATED_EVENT = "jojistats-avatar-updated"

function avatarCacheKey(userId: string) {
  return `jojistats-avatar-url-${userId}`
}

/**
 * What a profile stores for its picture: the file path inside the `avatars` bucket
 * (`<userId>/avatar.png`). Older profiles hold the full public link instead.
 */
export function avatarPathOf(value: string | null | undefined) {
  if (!value) return ""
  const withoutQuery = value.split("?")[0]
  const marker = "/avatars/"
  const at = withoutQuery.indexOf(marker)
  return at === -1 ? withoutQuery : withoutQuery.slice(at + marker.length)
}

const SIGNED_URL_SECONDS = 3600
const signedUrls = new Map<string, { url: string; expiresAt: number }>()

/** A short-lived link to a picture in the private bucket; reused until shortly before it expires. */
export async function signedAvatarUrl(value: string | null | undefined) {
  const path = avatarPathOf(value)
  if (!path) return null
  const cached = signedUrls.get(path)
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, SIGNED_URL_SECONDS)
  if (!data?.signedUrl) return null
  signedUrls.set(path, { url: data.signedUrl, expiresAt: Date.now() + SIGNED_URL_SECONDS * 1000 })
  return data.signedUrl
}

/** The picture to show for a stored avatar value (null while loading or when there is none). */
export function useAvatarSrc(value: string | null | undefined) {
  const [result, setResult] = useState<{ value: string; url: string | null } | null>(null)
  // Bumped when the person uploads a new picture to the same path
  const [version, setVersion] = useState(0)

  useEffect(() => subscribeAvatarUpdated(null, () => setVersion((n) => n + 1)), [])

  useEffect(() => {
    if (!value) return
    let cancelled = false
    signedAvatarUrl(value)
      .then((url) => !cancelled && setResult({ value, url }))
      .catch(() => !cancelled && setResult({ value, url: null }))
    return () => {
      cancelled = true
    }
  }, [value, version])

  return value && result?.value === value ? result.url : null
}

export function publishAvatarUpdated(userId: string, avatarUrl: string) {
  // The picture at this path changed: forget the link made for the old one
  signedUrls.delete(avatarPathOf(avatarUrl))
  window.localStorage.setItem(avatarCacheKey(userId), avatarUrl)
  window.dispatchEvent(
    new CustomEvent<string>(AVATAR_UPDATED_EVENT, { detail: avatarUrl })
  )
}

export function getUserAvatarCache(userId: string) {
  return window.localStorage.getItem(avatarCacheKey(userId))
}

export function subscribeAvatarUpdated(userId: string | null, onAvatarUpdated: (avatarUrl: string) => void) {
  const handleAvatarUpdated = (event: Event) => {
    onAvatarUpdated((event as CustomEvent<string>).detail)
  }

  const handleStorage = (event: StorageEvent) => {
    if (!userId) return
    if (event.key === avatarCacheKey(userId) && event.newValue) {
      onAvatarUpdated(event.newValue)
    }
  }

  window.addEventListener(AVATAR_UPDATED_EVENT, handleAvatarUpdated)
  window.addEventListener("storage", handleStorage)

  return () => {
    window.removeEventListener(AVATAR_UPDATED_EVENT, handleAvatarUpdated)
    window.removeEventListener("storage", handleStorage)
  }
}

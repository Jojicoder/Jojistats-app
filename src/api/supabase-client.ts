import { createClient } from "@supabase/supabase-js"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// PASSWORD_RECOVERY fires only once, possibly before the lazy-loaded reset page
// has mounted, so record it here as soon as the client exists.
let passwordRecovery = false
const recoveryListeners = new Set<() => void>()

supabase.auth.onAuthStateChange((event) => {
  if (event !== "PASSWORD_RECOVERY" && event !== "SIGNED_OUT") return
  passwordRecovery = event === "PASSWORD_RECOVERY"
  recoveryListeners.forEach((listener) => listener())
})

export const isPasswordRecovery = () => passwordRecovery

export function subscribePasswordRecovery(listener: () => void) {
  recoveryListeners.add(listener)
  return () => {
    recoveryListeners.delete(listener)
  }
}

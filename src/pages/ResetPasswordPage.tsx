import { useState, useSyncExternalStore } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  isPasswordRecovery,
  subscribePasswordRecovery,
  supabase,
} from "../api/supabase-client"
import AuthField from "../components/auth/AuthField"
import AuthLayout from "../components/auth/AuthLayout"

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  // Show the form only once Supabase has accepted the token from a reset email.
  const ready = useSyncExternalStore(subscribePasswordRecovery, isPasswordRecovery)

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault()
    setError("")

    if (password !== confirm) {
      setError("Passwords do not match")
      return
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters")
      return
    }

    try {
      setIsLoading(true)

      const { error } = await supabase.auth.updateUser({ password })

      if (error) {
        setError(error.message)
        return
      }

      await supabase.auth.signOut()
      navigate("/login", { replace: true, state: { passwordReset: true } })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout
      title={ready ? "Set new password" : "Reset password"}
      subtitle={ready ? "Choose a new password with at least 6 characters." : "Verifying link..."}
      homeTo="/"
    >
      {!ready ? (
        <div className="p-6 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-green-900 border-t-transparent" />
          <p className="mt-6 text-xs text-slate-600">
            This page is only accessible from a password reset email.
          </p>
          <Link to="/forgot-password" className="mt-4 block text-sm font-bold text-green-900 underline-offset-4 hover:underline">
            Resend reset email
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-6">
          <AuthField
            label="New password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="At least 6 characters"
          />

          <AuthField
            label="Confirm password"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            placeholder="Repeat password"
          />

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading || !password || !confirm}
            className="mt-6 w-full rounded-lg bg-green-900 px-4 py-3.5 text-sm font-bold text-white shadow transition-colors hover:bg-green-800 disabled:opacity-60"
          >
            {isLoading ? "Updating..." : "Update password"}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}

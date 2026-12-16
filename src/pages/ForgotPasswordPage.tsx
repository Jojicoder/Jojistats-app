import { useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "../api/supabase-client"
import AuthField from "../components/auth/AuthField"
import AuthLayout from "../components/auth/AuthLayout"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault()
    setError("")

    try {
      setIsLoading(true)

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (error) {
        setError(error.message)
        return
      }

      setSent(true)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout
      title={sent ? "Check your email" : "Forgot password"}
      subtitle={sent ? "Your reset link is on its way." : "Enter your email and we'll send you a reset link."}
      current="login"
      homeTo="/"
    >
      {sent ? (
        <div className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700 ring-1 ring-green-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6">
              <path d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            We sent a password reset link to{" "}
            <span className="font-semibold break-all text-slate-900">{email}</span>.
          </p>
          <p className="mt-4 text-xs text-slate-600">
            Can't find it? Check your spam folder.
          </p>
          <Link
            to="/login"
            className="mt-6 block rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition-colors hover:border-green-800 hover:text-green-900"
          >
            Back to login
          </Link>
        </div>
      ) : (
        <div className="p-6">
          <form onSubmit={handleSubmit}>
            <AuthField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
            />

            {error && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading || !email}
              className="mt-6 w-full rounded-lg bg-green-900 px-4 py-3.5 text-sm font-bold text-white shadow transition-colors hover:bg-green-800 disabled:opacity-60"
            >
              {isLoading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-600">
            <Link to="/login" className="font-bold text-green-900 underline-offset-4 hover:underline">
              Back to login
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  )
}

import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../api/supabase-client"
import AuthField from "../components/auth/AuthField"
import AuthLayout from "../components/auth/AuthLayout"

export default function SignupPage() {
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  // Optional: NY GBL 899-aa forbids making consent to electronic notice a condition of signing up.
  const [noticeConsent, setNoticeConsent] = useState(false)

  const handleSignup = async (event: { preventDefault(): void }) => {
    event.preventDefault()

    if (!name.trim()) {
      window.alert("Please enter your name.")
      return
    }

    try {
      setIsLoading(true)

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/awaiting-access`,
          data: {
            name: name.trim(),
            security_notice_consent_at: noticeConsent ? new Date().toISOString() : null,
          },
        },
      })

      if (error) {
        window.alert(error.message)
        return
      }

      if (!data.user) {
        window.alert("Signup failed.")
        return
      }

      if (!data.session) {
        window.alert("Account created. Please confirm your email, then log in.")
        navigate(`/awaiting-access?email=${encodeURIComponent(email.trim().toLowerCase())}&confirm=1`)
        return
      }

      window.alert("Account created. Please wait for access approval.")
      navigate("/stats")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create Account"
      subtitle="Create a JojiStats account."
      current="signup"
    >
      <form onSubmit={handleSignup} className="p-6">
        <AuthField
          label="Name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
        />

        <AuthField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
        />

        <AuthField
          label="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Create password"
        />

        <label className="mt-4 flex items-start gap-3 text-sm leading-5 text-slate-600">
          <input
            type="checkbox"
            checked={noticeConsent}
            onChange={(event) => setNoticeConsent(event.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-green-900"
          />
          <span>Email me notices about security incidents affecting my information. (Optional)</span>
        </label>

        <button
          type="submit"
          disabled={isLoading}
          className="mt-6 w-full rounded-lg bg-green-900 px-4 py-3.5 text-sm font-bold text-white shadow transition-colors hover:bg-green-800 disabled:opacity-60"
        >
          {isLoading ? "Creating..." : "Sign Up"}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-green-900 underline-offset-4 hover:underline">Login</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

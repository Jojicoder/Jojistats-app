import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../api/supabase-client"
import AuthField from "../components/auth/AuthField"
import AuthLayout from "../components/auth/AuthLayout"

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Everyone lands on the Stats page; its tabs cover each role
  const redirectAfterLogin = (nextEmail: string | null | undefined) => {
    const isAdmin = nextEmail?.trim().toLowerCase() === "admin@jojistats.com"
    navigate(isAdmin ? "/admin" : "/stats", { replace: true })
  }

  const handleLogin = async (event: { preventDefault(): void }) => {
    event.preventDefault()

    try {
      setIsLoading(true)

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        window.alert(error.message)
        return
      }

      redirectAfterLogin(data.user?.email ?? email)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Login"
      subtitle="Sign in to manage JojiStats."
      current="login"
    >
      <form onSubmit={handleLogin} className="p-6">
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
          placeholder="Enter password"
        />

        <button
          type="submit"
          disabled={isLoading}
          className="mt-6 w-full rounded-lg bg-green-900 px-4 py-3.5 text-sm font-bold text-white shadow transition-colors hover:bg-green-800 disabled:opacity-60"
        >
          {isLoading ? "Logging in..." : "Login"}
        </button>

        <p className="mt-3 text-center text-sm">
          <Link to="/forgot-password" className="text-slate-600 hover:text-green-900">
            Forgot your password?
          </Link>
        </p>

        <p className="mt-4 text-center text-sm text-slate-600">
          Need an account?{" "}
          <Link to="/signup" className="font-bold text-green-900 underline-offset-4 hover:underline">
            Sign Up
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}

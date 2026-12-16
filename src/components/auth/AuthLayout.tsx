import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import "../../pages/LandingPage.css"

export default function AuthLayout({
  title,
  subtitle,
  current,
  homeTo = "/stats",
  children,
}: {
  title: string
  subtitle: string
  /** Highlighted header link. Omit to hide the Login / Sign Up links. */
  current?: "login" | "signup"
  homeTo?: string
  children: ReactNode
}) {
  const linkClass = (page: "login" | "signup") =>
    page === current
      ? "rounded-lg bg-green-900 px-3 py-3 text-white shadow-sm hover:bg-green-800 sm:px-5"
      : "px-2 py-3 text-green-900 hover:underline"

  return (
    <div className="ballpark flex flex-1 flex-col bg-[#faf9f2] text-slate-950 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4">
      <header className="border-b border-slate-200 bg-white px-3 py-3 sm:px-6 sm:py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <Link to={homeTo} className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <img src="/logo.png" alt="" className="h-9 w-9 shrink-0 rounded-full object-cover sm:h-11 sm:w-11" />
            <span className="display-type block -skew-x-6 truncate text-xl text-[#0c462e] min-[375px]:text-2xl lg:text-3xl">
              JojiStats
            </span>
          </Link>
          {current && (
            <nav className="flex shrink-0 items-center gap-2 text-xs font-bold sm:text-sm">
              <Link to="/login" className={linkClass("login")}>Login</Link>
              <Link to="/signup" className={linkClass("signup")}>Sign Up</Link>
            </nav>
          )}
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-green-950/15 bg-white shadow-xl shadow-green-950/10">
          <div className="scoreboard border-b-4 border-[#ce392d] px-6 py-5 text-[#fff4db]">
            <h1 className="display-type -skew-x-6 text-4xl">{title}</h1>
            <p className="mt-1 text-sm">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}

import { Link } from "react-router-dom"
import ContactForm from "../components/contact/ContactForm"

import "./LandingPage.css"

function Baseball() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" className="size-7 -rotate-30">
      <circle cx="16" cy="16" r="14" />
      <path d="M6 6q12 10 0 20M26 6q-12 10 0 20M8 12l4-2m-3 6h5m-6 4 4 2m12-10-4-2m3 6h-5m6 4-4 2" />
    </svg>
  )
}

const features = [
  {
    label: "Record Games",
    desc: "Log batting and pitching results during or after a game.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7">
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="M9 12h6M9 16h4" />
      </svg>
    ),
  },
  {
    label: "Manage Players",
    desc: "Keep rosters organized across multiple seasons.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7">
        <circle cx="9" cy="7" r="3" />
        <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        <path d="M21 21v-2a4 4 0 0 0-3-3.87" />
      </svg>
    ),
  },
  {
    label: "View Stats",
    desc: "Batting averages, OBP, ERA, and more at a glance.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7">
        <path d="M3 3v18h18" />
        <path d="M7 16l4-6 4 4 4-8" />
      </svg>
    ),
  },
  {
    label: "Track Seasons",
    desc: "Compare performance year over year with ease.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
        <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" strokeWidth={2.5} strokeLinecap="round" />
      </svg>
    ),
  },
]

const steps = [
  {
    label: "Sign Up",
    desc: "Create a free account and confirm your email.",
  },
  {
    label: "Get Access",
    desc: "The admin approves you and assigns your team and role.",
  },
  {
    label: "Track Stats",
    desc: "View your team's stats. Recorders enter game results.",
  },
]

const recentGames = [
  { opponent: "Northview", result: "W 7-4", win: true },
  { opponent: "Riverside", result: "W 5-2", win: true },
  { opponent: "West Park", result: "L 3-6", win: false },
]

export default function LandingPage() {
  return (
    <div className="ballpark pb-0! flex flex-1 flex-col bg-[#faf9f2] text-slate-950 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_h2]:text-balance">
      {/* ── Header ── */}
      <header className="border-b-4 border-[#ce392d] bg-white px-3 py-2 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 sm:gap-x-4">
          <Link to="/" className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <img
              src="/logo.png"
              alt=""
              className="h-9 w-9 shrink-0 rounded-full object-cover sm:h-11 sm:w-11"
            />
            <span className="display-type block -skew-x-6 truncate text-xl text-[#0c462e] min-[375px]:text-2xl lg:text-3xl">
              JojiStats
            </span>
          </Link>

          <nav className="display-type order-last flex w-full justify-between overflow-x-auto sm:justify-start sm:gap-1 whitespace-nowrap pt-1 text-sm uppercase text-[#0c462e] lg:order-none lg:mr-auto lg:ml-6 lg:w-auto lg:pt-0">
            <a href="#features" className="rounded-md px-0 py-2 sm:px-3 transition-colors hover:bg-emerald-50">Features</a>
            <a href="#how" className="rounded-md px-0 py-2 sm:px-3 transition-colors hover:bg-emerald-50">How It Works</a>
            <Link to="/stats" className="rounded-md px-0 py-2 sm:px-3 text-[#ce392d] transition-colors hover:bg-emerald-50">Try the Demo</Link>
            <a href="#contact" className="rounded-md px-0 py-2 sm:px-3 transition-colors hover:bg-emerald-50">Contact</a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 text-xs font-bold lg:gap-5 sm:text-sm">
            <Link to="/login" className="px-1 py-3 text-green-900 hover:underline">
              Login
            </Link>
            <Link
              to="/signup"
              className="rounded-lg bg-green-900 px-3 py-2.5 text-white shadow-sm transition-colors hover:bg-green-800 sm:px-5"
            >
              Sign Up Free
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ── Hero ── */}
        <section className="relative overflow-hidden border-b border-slate-200 px-5 py-10 sm:py-16 lg:py-20 xl:py-24">
          <svg
            aria-hidden="true"
            viewBox="0 0 960 800"
            className="pointer-events-none absolute top-1/2 left-[calc(50%+min(27vw,336px))] hidden w-[min(65vw,820px)] -translate-1/2 text-green-900/10 lg:block"
            fill="none" stroke="currentColor" strokeWidth="2"
          >
            <path fill="currentColor" fillOpacity=".48" d="M480 748 20 288Q480-192 940 288Z" />
            <path d="M42 310Q480-145 918 310M270 538l210-210 210 210M304 572a249 249 0 0 1 352 0" />
            <path strokeDasharray="6 8" d="M60 328Q480-106 900 328" />
            <circle cx="480" cy="748" r="33" />
            <path fill="currentColor" d="M470 739h20v10l-10 9-10-9z" />
          </svg>
          <div className="relative mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_44%] xl:grid-cols-[1fr_480px] xl:gap-14">
            <div>
              <div className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.18em] text-green-900">
                <span aria-hidden="true" className="flex -skew-x-20 gap-1 text-[#c6372e]">
                  <span className="h-4 w-1.5 bg-current" />
                  <span className="h-4 w-1.5 bg-current" />
                  <span className="h-4 w-1.5 bg-current" />
                </span>
                Baseball Stats App
              </div>
              <h1 className="headline display-type mt-5 text-[#0c462e]">
                Baseball stats,<br />
                made <span className="relative text-green-700">simple.
                  <svg aria-hidden="true" className="absolute -bottom-1 left-0 w-full" viewBox="0 0 220 16">
                    <path fill="#ce392d" d="M0 12Q95-5 220 4Q92 6 3 16Z" />
                  </svg>
                </span>
              </h1>

              <p className="mt-6 max-w-lg text-pretty text-base leading-7 text-slate-600 sm:mt-8 sm:text-lg sm:leading-8">
                Record games, manage players, and visualize team performance — all in one app built for coaches.
              </p>

              <div className="mt-6 flex flex-col gap-3 min-[400px]:flex-row sm:mt-8">
                <Link
                  to="/signup"
                  className="rounded-lg bg-green-900 px-5 py-3.5 sm:px-7 text-center text-sm font-bold text-white shadow transition-colors hover:bg-green-800"
                >
                  Get Started — It's Free <span aria-hidden="true" className="ml-2">→</span>
                </Link>
                <a
                  href="#demo"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3.5 sm:px-7 text-center text-sm font-bold text-slate-700 transition-colors hover:border-green-800 hover:text-green-900"
                >
                  See Demo
                </a>
              </div>

              <p className="mt-4 text-xs leading-5 text-slate-600">No credit card required · Team access is approved by the admin</p>
            </div>

            {/* Dashboard preview */}
            <div className="w-full rounded-2xl border border-green-950/15 bg-white p-3 shadow-xl shadow-green-950/10 tabular-nums sm:p-5">
              <div className="scoreboard -m-3 mb-0 rounded-t-2xl border-b-4 border-[#ce392d] p-4 text-[#fff4db] sm:-m-5 sm:mb-0 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em]">Dashboard Preview</p>
                    <h2 className="text-2xl sm:text-3xl">Joji Wildcats</h2>
                  </div>
                  <span className="flex items-center gap-2 text-xs font-bold">
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" className="hidden min-[375px]:block">
                      <path fill="none" stroke="currentColor" d="M10 1l9 9-9 9-9-9zM10 6l4 4-4 4-4-4z" />
                    </svg>
                    2026 Season
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 divide-x divide-white/20 border-t border-white/25 pt-3 text-center">
                  {[
                    ["Games", "18"],
                    ["Team AVG", ".312"],
                    ["Runs", "124"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold uppercase tracking-widest">{label}</p>
                      <p className="display-type text-3xl sm:text-4xl">{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <p>Runs per Game</p>
                  <p>Last 7 games</p>
                </div>
                <ol className="mt-3 flex items-end gap-2" aria-label="Runs scored, oldest to newest">
                  {[6, 8, 4, 9, 3, 5, 7].map((runs, index) => (
                    <li key={index} className="group flex flex-1 flex-col items-center gap-1 text-xs font-bold text-green-950">
                      {runs}
                      <div
                        className="w-full rounded-t bg-[#337b56] group-last:bg-[#0c462e]"
                        style={{ height: runs * 7 }}
                      />
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 hidden grid-cols-2 gap-2.5 sm:grid">
                <div className="rounded-xl bg-[#fff4db] p-4 text-green-950">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ad3027]">Team Leader</p>
                  <p className="mt-2 text-base font-extrabold">M. Tanaka</p>
                  <p className="text-xs text-green-900">.421 AVG · 22 RBI</p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600">Recent Games</p>
                  <div className="mt-2.5 space-y-1.5">
                    {recentGames.map((game) => (
                      <div key={game.opponent} className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">{game.opponent}</span>
                        <span className={`font-bold ${game.win ? "text-green-700" : "text-rose-700"}`}>
                          {game.result}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Pain Point ── */}
        <section className="scoreboard border-b-4 border-[#ce392d] px-5 py-10 text-[#fff4db] sm:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-[#fff4db] text-[#ce392d]">
              <Baseball />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#fff4db] sm:text-3xl">
              Still managing stats on paper?
            </h2>
            <p className="mt-4 text-base leading-7 text-white/85 sm:text-lg sm:leading-8">
              Paper score sheets are useful, but calculating season stats and comparing player performance takes hours.
              With JojiStats, your game records automatically become team stats — no spreadsheets needed.
            </p>
          </div>
        </section>

        {/* ── Features ── */}
        <section id="features" className="border-b border-green-950/10 bg-white px-5 py-12 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-green-700">Features</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-green-950 sm:text-4xl">
                Everything your team needs
              </h2>
            </div>

            <div className="mt-8 grid gap-4 min-[480px]:grid-cols-2 sm:mt-10 sm:gap-5 lg:grid-cols-4">
              {features.map((f) => (
                <div
                  key={f.label}
                  className="group rounded-2xl bg-emerald-50 p-4 shadow-sm ring-1 ring-black/5 transition-shadow hover:shadow-md sm:p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-900 ring-1 ring-black/5 transition-colors group-hover:bg-green-900 group-hover:text-white group-hover:ring-green-900 sm:h-12 sm:w-12">
                    {f.icon}
                  </div>
                  <p className="mt-3 text-sm font-extrabold text-emerald-900 sm:mt-4 sm:text-base">{f.label}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600 sm:mt-1.5 sm:text-sm sm:leading-6">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How It Works ── */}
        <section id="how" className="border-b border-green-950/10 bg-emerald-50 px-5 py-12 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-green-700">How It Works</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-green-950 sm:text-4xl">
                Get started in 3 steps
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-3">
              {steps.map((step, index) => (
                <div key={step.label} className="relative">
                  {index < steps.length - 1 && (
                    <div
                      aria-hidden
                      className="absolute left-full top-12 hidden h-px w-6 bg-green-200 md:block"
                    />
                  )}
                  <div className="h-full rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-7">
                    <div className="flex h-11 w-11 items-center justify-center rotate-45 rounded-md bg-green-900 text-sm font-extrabold text-white shadow">
                      <span className="-rotate-45">{index + 1}</span>
                    </div>
                    <p className="mt-5 text-xl font-extrabold text-slate-950">{step.label}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Demo ── */}
        <section id="demo" className="scoreboard border-y-4 border-[#ce392d] px-5 text-[#fff4db] py-12 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-white/85">Demo</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#fff4db] sm:text-4xl">
                See it in action
              </h2>
              <p className="mt-3 text-sm text-white/85 sm:text-base">Sample team season</p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 md:grid-cols-4">
              {[
                { label: "Games Played", value: "18", icon: <Baseball /> },
                { label: "Team AVG", value: ".312", icon: features[2].icon },
                { label: "This Week", value: "3 games", icon: features[3].icon },
                { label: "Tracked Leaders", value: "4 players", icon: features[1].icon },
              ].map(({ label, value, icon }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-[#fff4db] p-3 shadow-sm sm:p-5"
                >
                  <div aria-hidden="true" className="inline-flex size-11 items-center justify-center rounded-xl bg-white text-emerald-900">
                    {icon}
                  </div>
                  <p className="mt-4 text-sm font-semibold text-slate-600">{label}</p>
                  <p className="mt-1 display-type text-3xl tabular-nums text-emerald-900 sm:text-4xl">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center">
              <Link
                to="/stats"
                className="display-type inline-block rounded-xl bg-[#fff4db] px-8 py-3.5 text-sm font-bold text-[#0c462e] shadow transition-colors hover:bg-white"
              >
                Try the Demo
              </Link>
            </div>
          </div>
        </section>

        {/* ── Contact ── */}
        <section id="contact" className="border-b border-green-950/10 bg-white px-5 py-12 sm:py-20">
          <div className="mx-auto max-w-2xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-green-700">Contact</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-green-950 sm:text-4xl">
                Get in touch
              </h2>
              <p className="mt-3 text-sm text-slate-600 sm:text-base">
                Questions, feedback, or want to join a team? Send us a message.
              </p>
            </div>

            <ContactForm className="mt-8 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-6" />
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="scoreboard relative overflow-hidden border-t-4 border-[#ce392d] px-5 py-14 text-[#fff4db] sm:py-20">
          <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-5 text-center sm:gap-6">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              Start tracking your team.
            </h2>
            <p className="max-w-xl text-sm text-white/85 sm:text-base">
              Turn game records into team and player stats. Free to use; access is approved by the admin.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/signup"
                className="display-type rounded-xl bg-[#fff4db] px-8 py-3.5 text-sm font-extrabold text-[#0c462e] shadow-lg transition-colors hover:bg-white"
              >
                Create Free Account
              </Link>
              <Link
                to="/login"
                className="display-type rounded-xl border border-white/40 px-8 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/10"
              >
                Log In
              </Link>
            </div>
          </div>
        </section>
      </main>

    </div>
  )
}

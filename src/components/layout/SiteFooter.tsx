import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { supabase } from "../../api/supabase-client"

const exploreLinks = [
  { label: "My Stats", to: "/stats" },
  { label: "MLB", to: "/mlb" },
  { label: "JBL", to: "/jbl" },
  { label: "Team Manager", to: "/stats?view=manager" },
  { label: "Seasons", to: "/stats?view=archive" },
]

export default function SiteFooter() {
  const navigate = useNavigate()
  const onJbl = useLocation().pathname.startsWith("/jbl")
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setLoggedIn(!!data.user))
    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) => {
      setLoggedIn(!!session)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  return (
    <footer
      className="scoreboard relative shrink-0 border-t-4 border-[#ce392d] text-[#fff4db]"
      // Team pages set --mlb-primary, so the footer follows the tab bar's color.
      style={{ backgroundColor: "color-mix(in srgb, var(--mlb-primary) 85%, black)" }}
    >
      <div className="mx-auto max-w-[1920px] px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid gap-8 md:grid-cols-[1fr_auto_auto] md:gap-x-20">

          {/* Brand */}
          <div>
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/logo.png"
                alt=""
                className="h-10 w-10 rounded-full bg-white object-cover ring-2 ring-white/15"
              />
              <span className="display-type -skew-x-6 text-2xl">JojiStats</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#fff4db]/75">
              Record games, manage your team, and explore baseball stats — all in one place.
            </p>
            <a
              href="https://jaabaseball.blogspot.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 display-type rounded-lg border border-[#fff4db]/40 px-4 py-2 text-base transition hover:bg-white/10"
            >
              JAA Baseball League Official Site
              <span aria-hidden="true">↗</span>
            </a>
          </div>

          {/* Explore */}
          <nav aria-label="Explore" className="md:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#fff4db]/65">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {exploreLinks.map(({ label, to }) => (
                <li key={label}>
                  <Link to={to} className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Account */}
          <nav aria-label="Account" className="md:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#fff4db]/65">Account</p>
            <ul className="mt-4 space-y-2.5">
              {loggedIn ? (
                <>
                  <li>
                    <Link to="/profile" className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                      Profile
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                      Contact
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="display-type text-lg text-[#fff4db]/85 transition hover:text-white"
                    >
                      Log Out
                    </button>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login" className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                      Log In
                    </Link>
                  </li>
                  <li>
                    <Link to="/signup" className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                      Sign Up
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="display-type text-lg text-[#fff4db]/85 transition hover:text-white">
                      Contact
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/20">
        <div className="mx-auto flex max-w-[1920px] flex-col gap-1.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-[#fff4db]/65">
            © {new Date().getFullYear()} JojiStats. All rights reserved.{" "}
            <Link to="/privacy" className="underline underline-offset-2 transition hover:text-white">
              Privacy Policy
            </Link>
          </p>
          {onJbl ? (
            <p className="max-w-xl text-xs text-[#fff4db]/80 sm:text-right">
              <strong>The JBL is fiction.</strong> Its teams, players, companies, games and news are made up and simulated.
              Real place names are used only as a setting, with no link to any real team, business or person.
            </p>
          ) : (
              <p className="text-xs text-[#fff4db]/65">
                Stats provided by{" "}
                <a
                  href="https://statsapi.mlb.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 transition hover:text-white"
                >
                  MLB Stats API
                </a>
                . Not affiliated with or endorsed by MLB.
              </p>
          )}
        </div>
      </div>
    </footer>
  )
}

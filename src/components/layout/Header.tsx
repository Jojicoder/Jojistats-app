import { Link, useNavigate } from "react-router-dom"
import { useEffect, useState, type ReactNode } from "react"
import { supabase } from "../../api/supabase-client"
import { fetchUserAccessByEmail } from "../../api/supabase-api"
import type { UserAccess } from "../../types"
import { avatarPathOf, subscribeAvatarUpdated, getUserAvatarCache, useAvatarSrc } from "../../utils/avatar"

export type HeaderProps = {
  /** Leave out `teams` on pages that have no team to choose. */
  teamName?: string
  teams?: string[]
  onChangeTeam?: (teamName: string) => void
  placeholder?: string
  /** Extra picker shown beside the team list, e.g. the MLB season. */
  seasonControl?: ReactNode
  /** A short line the visitor should read, shown in the middle of the header. */
  notice?: ReactNode
  isLoggedIn?: boolean
  accessRole?: UserAccess["role"] | null
  showAwaitingAccessLink?: boolean
}

function normalizeAccessRole(role: string | null | undefined) {
  if (
    role === "player" ||
    role === "recorder" ||
    role === "manager" ||
    role === "admin"
  ) {
    return role
  }

  return null
}

export default function Header({
  teamName = "",
  teams,
  onChangeTeam,
  placeholder,
  seasonControl,
  notice,
  isLoggedIn: isLoggedInProp,
  accessRole: accessRoleProp,
  showAwaitingAccessLink = false,
}: HeaderProps) {
  const navigate = useNavigate()

  const [authIsLoggedIn, setAuthIsLoggedIn] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const avatarSrc = useAvatarSrc(avatarUrl)
  const [accessRole, setAccessRole] = useState<UserAccess["role"] | null>(null)

  const isLoggedIn = isLoggedInProp ?? authIsLoggedIn
  const displayAccessRole = accessRoleProp !== undefined ? accessRoleProp : accessRole

  /* ---------------- AUTH ---------------- */

  useEffect(() => {
    const loadSessionProfile = async () => {
      const { data } = await supabase.auth.getUser()

      if (data.user) {
        setAuthIsLoggedIn(true)
        setUserId(data.user.id)
        const email = data.user.email?.trim().toLowerCase()

        const cachedUrl = getUserAvatarCache(data.user.id)
        if (cachedUrl) setAvatarUrl(cachedUrl)

        const { data: profile } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", data.user.id)
          .maybeSingle()

        const finalUrl = profile?.avatar_url ? avatarPathOf(profile.avatar_url) : cachedUrl || null
        setAvatarUrl(finalUrl)
        if (accessRoleProp !== undefined) {
          setAccessRole(accessRoleProp)
        } else if (email === "admin@jojistats.com") {
          setAccessRole("admin")
        } else if (email) {
          const access = await fetchUserAccessByEmail(email)
          setAccessRole(normalizeAccessRole(access?.role))
        }
      } else {
        setAuthIsLoggedIn(false)
        setUserId(null)
        setAvatarUrl(null)
        setAccessRole(null)
      }
    }

    loadSessionProfile()

    if (isLoggedInProp !== undefined) {
      return
    }

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setAuthIsLoggedIn(!!session)

        if (session?.user) {
          setUserId(session.user.id)
          const email = session.user.email?.trim().toLowerCase()
          const cachedUrl = getUserAvatarCache(session.user.id)
          if (cachedUrl) setAvatarUrl(cachedUrl)

          const { data: profile } = await supabase
            .from("profiles")
            .select("avatar_url")
            .eq("id", session.user.id)
            .maybeSingle()

          setAvatarUrl(profile?.avatar_url ? avatarPathOf(profile.avatar_url) : cachedUrl || null)
          if (accessRoleProp !== undefined) {
            setAccessRole(accessRoleProp)
          } else if (email === "admin@jojistats.com") {
            setAccessRole("admin")
          } else if (email) {
            const access = await fetchUserAccessByEmail(email)
            setAccessRole(normalizeAccessRole(access?.role))
          }
        } else {
          setUserId(null)
          setAvatarUrl(null)
          setAccessRole(null)
        }
      }
    )

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [accessRoleProp, isLoggedInProp])

  useEffect(() => subscribeAvatarUpdated(userId, setAvatarUrl), [userId])

  /* ---------------- LOGOUT ---------------- */

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  /* ---------------- UI ---------------- */

  return (
    <header className="shrink-0 overflow-hidden border-b border-gray-200 bg-white px-3 py-2 shadow-sm xl:px-5 xl:py-3">
      <div className="mx-auto max-w-[1920px]">
      <div className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 xl:gap-x-3 xl:gap-y-0 ${notice ? "xl:grid-cols-[auto_auto_minmax(0,1fr)_auto]" : ""}`}>

        {/* LOGO, TITLE and PICKERS */}
          <Link to="/stats" className="shrink-0 xl:row-span-2">
            <img
              src="/logo.png"
              alt="JojiStats logo"
              className="h-8 w-8 rounded-full object-cover xl:h-14 xl:w-14"
            />
          </Link>

            <Link
              to="/stats"
              className="display-type block min-w-0 -skew-x-6 truncate text-xl text-[#0c462e] sm:text-2xl xl:self-end xl:text-4xl"
            >
              JojiStats
            </Link>

            <div className="col-span-3 row-start-2 flex min-w-0 flex-wrap items-center gap-2 max-[379px]:row-start-3 xl:col-span-1 xl:col-start-2 xl:self-start">
              {teams && (
                <select
                  value={teams.includes(teamName) ? teamName : ""}
                  onChange={(event) => onChangeTeam?.(event.target.value)}
                  className="mt-0.5 w-44 max-w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 xl:mt-1 xl:w-44"
                  disabled={teams.length === 0}
                >
                  {teams.length === 0 ? (
                    <option value="">No teams</option>
                  ) : (
                    <>
                      {placeholder && <option value="">{placeholder}</option>}
                      {teams.map((team) => (
                        <option key={team} value={team}>
                          {team}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              )}
              {seasonControl && <div className="mt-0.5 xl:mt-1">{seasonControl}</div>}
            </div>

        {notice && (
          <p className="col-span-3 text-xs leading-snug text-gray-700 max-[379px]:row-start-4 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:max-w-xl xl:justify-self-center xl:text-center xl:text-sm">
            {notice}
          </p>
        )}

        {/* RIGHT */}
        <div className={`${notice ? "xl:col-start-4 " : ""}col-start-3 row-start-1 flex max-w-[56vw] max-[379px]:col-span-3 max-[379px]:col-start-1 max-[379px]:row-start-2 max-[379px]:max-w-none max-[379px]:justify-start flex-wrap items-center justify-end gap-1 sm:gap-2 xl:row-span-2 xl:max-w-none xl:flex-nowrap xl:gap-3`}>

          {isLoggedIn ? (
            <>
              <div className="flex flex-wrap items-center justify-end gap-y-1 divide-x divide-gray-300">
                <Link
                  to="/mlb"
                  className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                >
                  MLB
                </Link>

                <Link
                  to="/jbl"
                  className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                >
                  JBL
                </Link>

                {displayAccessRole === "recorder" && (
                  <Link
                    to="/stats?view=record"
                    className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                  >
                    Record Game
                  </Link>
                )}

                {displayAccessRole === "player" && (
                  <Link
                    to="/stats?view=player"
                    className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                  >
                    My Player
                  </Link>
                )}

                {displayAccessRole === "manager" && (
                  <Link
                    to="/stats?view=manager"
                    className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                  >
                    Manager
                  </Link>
                )}

                {displayAccessRole === "admin" && (
                  <Link
                    to="/admin"
                    className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                  >
                    Admin
                  </Link>
                )}

                {showAwaitingAccessLink && !displayAccessRole && (
                  <Link
                    to="/awaiting-access"
                    className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                  >
                    Check Access
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
                >
                  Logout
                </button>
              </div>

              <img
                src={avatarSrc || "/logo.png"}
                alt="avatar"
                className="h-8 w-8 cursor-pointer rounded-full border border-gray-200 object-cover xl:h-10 xl:w-10"
                onClick={() => navigate("/profile")}
              />
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-y-1 divide-x divide-gray-300">
              <Link
                to="/mlb"
                className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
              >
                MLB
              </Link>

              <Link
                to="/jbl"
                className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
              >
                JBL
              </Link>

              <Link
                to="/login"
                className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
              >
                Login
              </Link>

              <Link
                to="/signup"
                className="whitespace-nowrap px-1.5 text-sm sm:px-2.5 sm:text-lg font-bold uppercase tracking-wide text-green-900 hover:text-[#ce392d] xl:px-4 xl:text-xl"
              >
                Sign Up
              </Link>
            </div>
          )}

        </div>
      </div>
      </div>
    </header>
  )
}

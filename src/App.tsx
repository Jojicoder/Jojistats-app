import { lazy, Suspense, useEffect, useState } from "react"
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom"

import { supabase } from "./api/supabase-client"
import OfflineSyncBanner from "./components/layout/OfflineSyncBanner"
import SiteFooter from "./components/layout/SiteFooter"

const AdminPage = lazy(() => import("./pages/AdminPage"))
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"))
const LandingPage = lazy(() => import("./pages/LandingPage"))
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"))
const StatsPage = lazy(() => import("./pages/StatsPage"))
const LoginPage = lazy(() => import("./pages/LoginPage"))
const SignupPage = lazy(() => import("./pages/SignupPage"))
const AwaitingAccessPage = lazy(() => import("./pages/AwaitingAccessPage"))
const ProfilePage = lazy(() => import("./pages/ProfilePage"))
const ContactPage = lazy(() => import("./pages/ContactPage"))
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"))
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"))
const MLBPage = lazy(() => import("./pages/MLBPage"))
const MLBTeamPage = lazy(() => import("./pages/MLBTeamPage"))
const MLBGamePage = lazy(() => import("./pages/MLBGamePage"))
const JBLPage = lazy(() => import("./pages/JBLPage"))
const JBLTeamPage = lazy(() => import("./pages/JBLTeamPage"))
const JBLGamePage = lazy(() => import("./pages/JBLGamePage"))
const SeasonPage = lazy(() => import("./pages/SeasonPage"))

function PageFallback() {
  return <div className="p-6 text-gray-600">Loading...</div>
}

function AdminGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const [isLoading, setIsLoading] = useState(true)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    const checkUser = async () => {
      const { data } = await supabase.auth.getUser()

      setIsLoggedIn(!!data.user)
      setIsAdmin(data.user?.email === "admin@jojistats.com")
      setIsLoading(false)
    }

    checkUser()
  }, [])

  if (isLoading) {
    return <div className="p-6 text-gray-600">Checking auth...</div>
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (!isAdmin) {
    return <Navigate to="/stats" replace />
  }

  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-dvh flex-col">
        <OfflineSyncBanner />
        <div className="site-page-content flex flex-1 flex-col">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />

              <Route path="/stats" element={<StatsPage />} />
              <Route path="/states" element={<Navigate to="/stats" replace />} />

              <Route path="/record-game" element={<Navigate to="/stats?view=record" replace />} />

              <Route path="/manager" element={<Navigate to="/stats?view=manager" replace />} />
              <Route path="/player" element={<Navigate to="/stats?view=player" replace />} />
              <Route path="/seasons" element={<Navigate to="/stats?view=archive" replace />} />
              <Route path="/sim" element={<Navigate to="/jbl" replace />} />
              <Route path="/jbl" element={<JBLPage />} />
              <Route path="/jbl/teams/:teamId" element={<JBLTeamPage />} />
              <Route path="/jbl/games/:gameId" element={<JBLGamePage />} />
              <Route path="/season" element={<SeasonPage />} />
              <Route path="/mlb" element={<MLBPage />} />
              <Route path="/mlb/teams/:teamId" element={<MLBTeamPage />} />
              <Route path="/mlb/games/:gamePk" element={<MLBGamePage />} />

              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminPage />
                  </AdminGuard>
                }
              />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/awaiting-access" element={<AwaitingAccessPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </div>
        <SiteFooter />
      </div>
    </BrowserRouter>
  )
}

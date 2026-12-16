import { Link } from "react-router-dom"
import Header from "../components/layout/Header"
import PageBanner from "../components/layout/PageBanner"

export default function NotFoundPage() {
  return (
    <div className="flex flex-1 flex-col bg-[#faf9f2] text-slate-950">
      <Header />
      <PageBanner kicker="404" title="Page not found" text="The page you are looking for does not exist or has moved." />

      <main className="mx-auto w-full max-w-3xl px-5 py-10">
        <div className="flex flex-wrap gap-3">
          <Link to="/" className="rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900">
            Go to home
          </Link>
          <Link to="/stats" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-500">
            View stats
          </Link>
        </div>
      </main>
    </div>
  )
}

import { Link } from "react-router-dom"
import Header from "../components/layout/Header"

export default function NotFoundPage() {
  return (
    <div className="flex flex-1 flex-col bg-[#f7f8f3] text-slate-950">
      <Header />

      <main className="mx-auto max-w-2xl px-5 py-20 text-center sm:py-28">
        <p className="text-xs font-bold uppercase tracking-widest text-green-700">404</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-green-950 sm:text-5xl">
          Page not found
        </h1>
        <p className="mt-3 text-sm text-slate-500 sm:text-base">
          The page you are looking for does not exist or has moved.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="rounded-full bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900">
            Go to home
          </Link>
          <Link to="/stats" className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-500">
            View stats
          </Link>
        </div>
      </main>
    </div>
  )
}

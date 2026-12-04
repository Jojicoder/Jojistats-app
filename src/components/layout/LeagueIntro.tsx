import type { ReactNode } from "react"

export type LeagueIntroTab = { view: string; label: string; text: string }

type LeagueIntroProps = {
  label: string
  title: string
  lead: ReactNode
  /** Short facts shown as chips, e.g. "18 teams". */
  facts?: string[]
  tabs: readonly LeagueIntroTab[]
  onOpenTab: (view: string) => void
}

// This screen only shows while no team is picked, so the colors are fixed to the site green (same as the footer).
const HERO_BACKGROUND = "linear-gradient(135deg, #052e16 0%, #0b3d1f 55%, #166534 100%)"

const STEPS = [
  { title: "Pick a team", text: "Use the menu at the top to open a team's overview." },
  { title: "Or explore a tab", text: "Start with standings, players or news from the cards below." },
]

/** Shown on a league page when no team is selected, so the page is not empty. */
export default function LeagueIntro({ label, title, lead, facts, tabs, onOpenTab }: LeagueIntroProps) {
  return (
    <div className="space-y-5">
      <section
        className="overflow-hidden rounded-2xl p-6 text-white shadow-sm sm:p-9"
        style={{ background: HERO_BACKGROUND }}
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-green-300">{label}</p>
        <h2 className="mt-2 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">{lead}</p>

        {facts && facts.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {facts.map((fact) => (
              <li
                key={fact}
                className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white ring-1 ring-white/20"
              >
                {fact}
              </li>
            ))}
          </ul>
        )}

        <ol className="mt-7 grid gap-3 sm:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3 rounded-xl bg-black/20 p-4 ring-1 ring-white/10">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm font-black text-green-900">
                {index + 1}
              </span>
              <span>
                <span className="block text-sm font-bold">{step.title}</span>
                <span className="mt-0.5 block text-sm text-white/70">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Tabs">
        <h3 className="mb-3 px-1 text-xs font-black uppercase tracking-widest text-green-900">What you can explore</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tabs.map((tab) => (
            <button
              key={tab.view}
              type="button"
              onClick={() => onOpenTab(tab.view)}
              className="group relative overflow-hidden rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700"
            >
              <span
                className="absolute inset-y-0 left-0 w-1.5"
                style={{ background: "#166534" }}
                aria-hidden="true"
              />
              <span className="flex items-center justify-between gap-3">
                <span className="text-base font-black text-gray-900">{tab.label}</span>
                <span
                  className="text-lg text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-green-700"
                  aria-hidden="true"
                >
                  →
                </span>
              </span>
              <span className="mt-1.5 block text-sm leading-relaxed text-gray-500">{tab.text}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

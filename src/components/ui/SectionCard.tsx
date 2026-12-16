import type { ReactNode } from "react"

/** White panel with a heading. `roomy` adds the wider padding used on manager screens. */
export default function SectionCard({
  title, children, roomy = false,
}: {
  title: string
  children: ReactNode
  roomy?: boolean
}) {
  return (
    <section className={`rounded-2xl border border-green-950/10 bg-white shadow-sm ${roomy ? "p-5 sm:p-6" : "p-4 sm:p-5"}`}>
      <h2 className="text-xl text-[#0c462e]">{title}</h2>
      {children}
    </section>
  )
}

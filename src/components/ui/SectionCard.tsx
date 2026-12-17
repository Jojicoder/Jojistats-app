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
    <section className={`rounded-2xl bg-white shadow-sm ${roomy ? "p-4 sm:p-5" : "p-3 sm:p-4"}`}>
      <h2 className="text-base font-bold text-gray-900">{title}</h2>
      {children}
    </section>
  )
}

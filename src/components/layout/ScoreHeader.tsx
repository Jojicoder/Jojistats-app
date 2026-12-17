import type { ReactNode } from "react"

type ScoreHeaderProps = {
  eyebrow: ReactNode
  title: ReactNode
  /** Jersey number, team logo or photo shown before the title. */
  leading?: ReactNode
  /** Toggles or a season label, on the right from tablet width up. */
  actions?: ReactNode
  stats?: [label: string, value: ReactNode][]
  children?: ReactNode
  className?: string
}

/** The scoreboard band that opens a page. On MLB and JBL pages it takes the team color. */
export default function ScoreHeader({ eyebrow, title, leading, actions, stats, children, className = "rounded-2xl" }: ScoreHeaderProps) {
  return (
    <div className={`scoreboard score-band border-b-[3px] border-[#ce392d] p-3 text-[#fff4db] sm:px-5 sm:py-4 ${className}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {leading}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-white/85">{eyebrow}</p>
            <h1 className="break-words text-2xl font-extrabold leading-tight">{title}</h1>
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
      {stats && (
        <dl className="mt-3 grid auto-cols-fr grid-flow-col divide-x divide-white/20 border-t border-white/20 pt-3 text-center">
          {stats.map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col items-center justify-center gap-1 sm:flex-row sm:gap-3">
              <dt className="text-xs uppercase tracking-wide text-white/85">{label}</dt>
              <dd className="whitespace-nowrap text-2xl font-extrabold leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </div>
  )
}

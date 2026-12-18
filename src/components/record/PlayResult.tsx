import type { SwingInfo } from "./StrikeZoneView"

type Props = {
  label: string
  color: string
  shadow?: string
  swing?: SwingInfo | null
  out?: string
  field?: boolean
}

// On phones use the empty space beside B/S/O. On larger screens keep the
// result below home plate, leaving the bottom line for batted-ball metrics.
export default function PlayResult({ label, color, shadow, swing, out, field }: Props) {
  return (
    <div
      className={`
        pointer-events-none absolute right-5 top-[116px] sm:top-[126px] z-20 flex w-[calc(100%-212px)] max-w-44 select-none flex-col items-center justify-center gap-1 rounded-xl bg-slate-950/90 px-2 py-1.5 text-center font-black leading-none
        md:top-auto md:right-auto md:left-[calc(50%-20px)] md:w-max md:max-w-[calc(100%-600px)] md:-translate-x-1/2 md:flex-row md:flex-wrap md:rounded-xl md:px-1 md:py-1
        lg:left-1/2 lg:max-w-none lg:gap-3 lg:rounded-full lg:px-4
        ${field ? "md:bottom-5" : "md:bottom-3"}
      `}
      style={{ animation: "fadeInPop 0.18s ease-out forwards" }}
    >
      <span className="text-[clamp(12px,4vw,20px)] leading-none tracking-wide md:text-xs lg:text-xl xl:text-2xl" style={{ color, textShadow: shadow ? `0 0 12px ${shadow}` : undefined }}>
        {label}
      </span>
      {out && <span className="text-[10px] leading-none text-red-400 uppercase lg:text-xs">{out}</span>}
      {swing && swing.detail !== label && (
        <span className="flex flex-wrap items-center justify-center gap-1 text-[10px] md:text-[9px] leading-none uppercase lg:gap-2 lg:text-sm">
          <span style={{ color: swing.color }}>{swing.detail}</span>
          {swing.metric && <span className="font-bold text-slate-200">{swing.metric}</span>}
        </span>
      )}
    </div>
  )
}

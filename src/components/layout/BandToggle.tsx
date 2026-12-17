type BandToggleProps<V extends string | number> = {
  options: readonly (readonly [value: V, label: string])[]
  value: V | null
  onChange: (value: V) => void
}

/** Segmented control for use inside a ScoreHeader. */
export default function BandToggle<V extends string | number>({ options, value, onChange }: BandToggleProps<V>) {
  return (
    <div className="flex flex-1 flex-wrap rounded-xl bg-black/25 p-1">
      {options.map(([option, label]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`flex-1 rounded-lg px-4 py-2 text-sm transition ${value === option ? "bg-[#fff4db] text-[var(--mlb-primary,#0c462e)]" : "text-white hover:bg-white/10"}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

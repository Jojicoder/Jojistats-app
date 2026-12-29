export default function LeagueBanner({ label, title, description, logo }: {
  label: string
  title: string
  description: string
  logo?: string
}) {
  return (
    <section className="league-heading relative isolate overflow-hidden rounded-2xl px-5 py-5 text-white shadow-sm sm:px-8 sm:py-6">
      <svg aria-hidden="true" viewBox="0 0 360 210" className="absolute top-1/2 right-0 -z-10 h-[130%] -translate-y-1/2 text-white opacity-[.08] sm:opacity-25" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M180 196 46 62Q180 -42 314 62Z M180 196 125 141 180 86 235 141Z" />
        <path d="M103 119Q180 25 257 119M54 70Q180 -26 306 70" strokeDasharray="4 4" />
        <circle cx="180" cy="141" r="9" />
        {[125,180,235].map(x => <path key={x} transform={`translate(${x} ${x === 180 ? 86 : 141})`} fill="currentColor" d="M0 -5 5 0 0 5 -5 0Z" />)}
      </svg>
      <div className="flex items-center gap-4">
        {logo && <img src={logo} alt="" className="hidden size-20 object-contain sm:block" />}
        <div>
          <p className="text-xs uppercase tracking-[.18em] text-white/80">{label}</p>
          <h1 className="mt-1 text-4xl leading-none sm:text-5xl">{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/90">{description}</p>
        </div>
      </div>
    </section>
  )
}

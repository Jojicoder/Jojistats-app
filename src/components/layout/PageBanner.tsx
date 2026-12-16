/** Full-width scoreboard band that titles a standalone page. */
export default function PageBanner({
  kicker,
  title,
  text,
}: {
  kicker: string
  title: string
  text?: string
}) {
  return (
    <div className="scoreboard border-b-4 border-[#ce392d] px-5 py-8 text-[#fff4db] sm:py-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em]">{kicker}</p>
        <h1 className="display-type mt-1 -skew-x-6 text-4xl sm:text-6xl">{title}</h1>
        {text && <p className="mt-2 text-sm sm:text-base">{text}</p>}
      </div>
    </div>
  )
}

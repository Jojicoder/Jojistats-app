import ScoreHeader from "./ScoreHeader"

/** Titles a standalone page, lined up with its content column. */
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
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 sm:px-6 sm:pt-6">
      <ScoreHeader eyebrow={kicker} title={title}>
        {text && <p className="mt-2 text-sm">{text}</p>}
      </ScoreHeader>
    </div>
  )
}

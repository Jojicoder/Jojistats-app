import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { brands, drawSponsorPanel } from "../record/sponsorBoards"

type Id = keyof typeof brands

/** A company's board, drawn the way it hangs in the park. */
export function SponsorLogo({ id, scale }: { id: string; scale: number }) {
  const brand = brands[id as Id]
  const ref = useRef<HTMLCanvasElement>(null)
  const ratio = window.devicePixelRatio || 1
  useEffect(() => {
    const ctx = ref.current?.getContext("2d")
    if (!ctx || !brand) return
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 36 * scale * ratio, 9 * scale * ratio)
    drawSponsorPanel(ctx, brand)
  }, [brand, scale, ratio])
  if (!brand) return null
  return <canvas ref={ref} role="img" aria-label={brand.name} width={72 * scale * ratio} height={19 * scale * ratio}
    style={{ width: 72 * scale, height: 19 * scale }} className="max-w-full rounded-sm" />
}

/** The logo as a door to the company's page. */
export function SponsorLink({ id, scale = 1.5 }: { id: string; scale?: number }) {
  const keepSeason = useKeepJblSeason()
  const brand = brands[id as Id]
  if (!brand) return null
  return (
    <Link to={keepSeason(`/jbl?view=companies&company=${id}`)} title={`${brand.name}: company page`}
      className="inline-block max-w-full align-middle transition hover:opacity-75">
      <SponsorLogo id={id} scale={scale} />
    </Link>
  )
}

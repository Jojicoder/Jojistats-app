import { baseTiming, type BasePlay } from "./basePlay"
import { drawFielder } from "./fielderSprite"
import { drawRunner, runProgress } from "./runnerSprite"

type Frame = { x: number; y: number; width: number; height: number }
type Uniforms = { offense: string; accent: string; defense: string; cap: string; trim: string; runnerCap?: string
  skinOf?: (name: string | null | undefined, batting?: boolean) => string | undefined; positions?: Partial<Record<string, string>> }
type Action = {
  lead: number
  after: number
  first?: boolean
  third?: boolean
  play?: BasePlay
  time?: number
}

const ease = (t: number) => t * t * (3 - 2 * t)

// The cameras look back from the next bag. Use the pitch or base-play clock
// directly so a replay can seek to any frame without accumulating steps.
export function drawRunnerCameras(ctx: CanvasRenderingContext2D, slot: Frame, first: string | null,
  third: string | null, colors: Uniforms, action: Action) {
  const { play, time = 0 } = action
  const timing = play && baseTiming(play)
  // The scoreboard already contains the result. Show the runner at the origin
  // of the play until the cutaway ends, including on caught stealings.
  if (play) {
    const origin = "success" in play
      ? ({ second: "first", third: "second", home: "third" } as const)[play.base]
      : play.base
    if (origin === "first") first = play.runner
    if (origin === "third") third = play.runner
    if (origin === "second" && third === play.runner) third = null
  }
  const count = Number(!!first) + Number(!!third)
  const w = slot.width
  if (!count || w <= 0) return
  const gap = Math.max(4, w * 0.035)
  const h = Math.min(w * 0.87, (slot.height - gap * (count + 1)) / count)
  if (h < 42) return
  let y = slot.y + (slot.height - h * count - gap * (count - 1)) / 2

  for (const base of ["first", "third"] as const) {
    const name = base === "first" ? first : third
    if (!name) continue
    const active = play?.runner === name
    const steal = active && timing?.steal
    const returning = active && !steal
    const start = steal ? 0 : 170
    const progress = active && timing ? runProgress((time - start) / (timing.arrival - start)) : 0
    const advance = action[base]
    const lead = play ? 1 : ease(action.lead) * (advance ? 1 : 1 - ease(action.after))
    const burst = steal ? progress : advance ? ease(action.after) : 0
    const distance = returning ? 1 - progress : lead
    const slide = Math.max(0, (progress - (steal ? 0.74 : 0.42)) / (steal ? 0.26 : 0.58))
    const side = base === "first" ? 1 : -1
    const bar = Math.min(h * 0.27, w * 0.125)
    const field = h - bar
    // Cut to the receiving bag as the throw arrives. The label follows the camera.
    const receiving = steal && progress > 0.6
    const bagX = w * (0.5 + side * (receiving ? 0.18 : -0.23))
    const bagY = bar + field * 0.74
    const scale = field / 43
    ctx.save()
    ctx.translate(slot.x, y)
    ctx.beginPath()
    ctx.roundRect(0, 0, w, h, w * 0.052)
    ctx.clip()
    const turf = ctx.createLinearGradient(0, bar, 0, h)
    turf.addColorStop(0, "#102434")
    turf.addColorStop(0.24, "#203c48")
    turf.addColorStop(0.25, "#286344")
    turf.addColorStop(0.55, "#408452")
    turf.addColorStop(1, "#21442e")
    ctx.fillStyle = turf
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = "#d5b36e"
    ctx.fillRect(0, bar + field * 0.08, w, field * 0.015)
    ctx.fillStyle = "#95532e"
    ctx.beginPath()
    ctx.ellipse(w / 2, h, w * 0.86, field * 0.54, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#ffebcb88"
    ctx.fillRect(0, bagY, w, 0.6 * scale)
    ctx.fillStyle = "#fff8ec"
    ctx.beginPath()
    ctx.moveTo(bagX - scale * 6, bagY + scale * 1.5)
    ctx.lineTo(bagX - scale * 4, bagY - scale * 1.5)
    ctx.lineTo(bagX + scale * 4, bagY - scale * 1.5)
    ctx.lineTo(bagX + scale * 6, bagY + scale * 1.5)
    ctx.fill()

    const guarding = returning || receiving
    const face = receiving ? -side : side
    drawFielder(ctx, bagX - face * w * 0.105, bagY - scale * 3, scale * 0.64, face, 0,
      guarding && timing ? time - timing.catchAt : -Infinity, -Infinity, "throw",
      colors.defense, colors.cap, colors.trim, { cover: true, tag: guarding && timing ? time - timing.tag : undefined,
        skin: colors.skinOf?.(colors.positions?.[receiving ? (base === "first" ? "2B" : "C") : (base === "first" ? "1B" : "3B")]) })

    const along = receiving ? progress - 1 : returning ? 0.33 * distance : 0.12 + 0.21 * distance + 0.21 * burst
    const x = bagX + side * w * along
    const feet = bagY + field * (guarding ? 0.04 : 0.03 + distance * 0.07 + burst * 0.04)
    const running = burst > 0 || progress > 0 || (lead > 0 && lead < 1)
    const heading = guarding ? { x: -face, y: 0.18 } : { x: side * 0.28, y: 1 }
    drawRunner(ctx, x, feet, scale * (0.89 + 0.1 * distance + 0.09 * burst), heading,
      progress * (steal ? 84 : 36) + distance * 9 + (steal ? 0 : burst * 16),
      slide ? (steal ? "slide" : "dive") : running ? "run" : "stand", colors.offense, colors.accent,
      active && timing && time >= timing.call ? (timing.out ? "#ff856c" : "#66ffa1") : undefined,
      timing ? time - timing.arrival : 0, { ready: !running, jog: !burst && !progress, slideT: slide, cap: colors.runnerCap, skin: colors.skinOf?.(name, true) })

    ctx.fillStyle = "#111820"
    ctx.fillRect(0, 0, w, bar)
    ctx.textBaseline = "middle"
    ctx.textAlign = "left"
    ctx.font = `800 ${bar * 0.56}px "Barlow Condensed", sans-serif`
    ctx.fillStyle = "#ffce59"
    const label = receiving ? (base === "first" ? "2B" : "HOME") : (base === "first" ? "1B" : "3B")
    ctx.fillText(label + " CAM", w * 0.05, bar * 0.52)
    ctx.textAlign = "right"
    ctx.fillStyle = "#fff"
    ctx.fillText(name.toUpperCase(), w * 0.95, bar * 0.52, w * 0.59)
    ctx.restore()
    y += h + gap
  }
}

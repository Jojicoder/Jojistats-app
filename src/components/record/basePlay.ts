import { drawFielder } from "./fielderSprite"
import { drawRunner, runProgress } from "./runnerSprite"
import { drawUmpire } from "./umpireSprite"
import { bags } from "./fieldTimeline"

export type BasePlay =
  | { runner: string; base: "first" | "second" | "third"; out: boolean }
  | { runner: string; base: "second" | "third" | "home"; success: boolean }

export function baseTiming(event: BasePlay) {
  const steal = "success" in event
  const out = steal ? !event.success : event.out
  const release = steal ? 480 : 280
  const catchAt = steal ? 1000 : 660
  const tag = catchAt + 150
  return { steal, out, release, catchAt, tag, arrival: tag + (out ? 100 : -95), call: tag + 85 }
}

// Brief overhead cutaway. This keeps both ends of the throw in view even
// when the destination would be offscreen in the catcher's camera.
export function drawBasePlay(ctx: CanvasRenderingContext2D, w: number, h: number, event: BasePlay,
  t: number, jersey: string, cap: string, trim: string, offense: string, accent: string, offenseCap?: string,
  skins: { thrower?: string; receiver?: string; runner?: string } = {}) {
  const { steal, out, release, catchAt, tag, arrival, call } = baseTiming(event)
  const { base } = event
  const s = Math.min(w / 375, h / 225)
  const x = w / 2
  const y = h * 0.85
  const project = (p: {x: number; y: number}) => ({ x: x + p.x * s, y: y - p.y * s })
  const bag = project(bags[base])
  const origin = project(steal ? bags.home : { x: 0, y: 60.5 })
  const from = project(base === "second" ? bags.first : base === "third" ? bags.second : bags.third)
  const next = project(base === "first" ? bags.second : base === "second" ? bags.third : bags.home)
  const start = steal ? from : { x: bag.x + (next.x - bag.x) * 0.48, y: bag.y + (next.y - bag.y) * 0.48 }
  const dir = Math.sign(bag.x - origin.x) || -1
  const f = Math.sign(start.x - bag.x) || 1
  const clamp = (v: number) => Math.max(0, Math.min(1, v))
  ctx.save()
  const grass = ctx.createLinearGradient(0, 0, 0, h)
  grass.addColorStop(0, "#0f2635")
  grass.addColorStop(1, "#166534")
  ctx.fillStyle = grass
  ctx.fillRect(0, 0, w, h)
  ctx.beginPath()
  for (const b of Object.values(bags)) ctx.lineTo(project(b).x, project(b).y)
  ctx.closePath()
  ctx.lineWidth = 16 * s
  ctx.strokeStyle = "#925532"
  ctx.stroke()
  ctx.lineWidth = s
  ctx.strokeStyle = "#fee7c8"
  ctx.stroke()
  for (const b of Object.values(bags)) {
    const p = project(b)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = "#fff"
    ctx.fillRect(-3 * s, -3 * s, 6 * s, 6 * s)
    ctx.restore()
  }
  ctx.fillStyle = "#925532"
  ctx.beginPath()
  ctx.ellipse(x, y - 60.5 * s, 13 * s, 9 * s, 0, 0, 2 * Math.PI)
  ctx.fill()
  const homeSteal = steal && base === "home"
  const source = drawFielder(ctx, origin.x, origin.y, s, homeSteal ? 1 : dir, 0, t, homeSteal ? -Infinity : t - release,
    "throw", jersey, cap, trim, { crouch: steal ? 1 - clamp((t - 90) / 230) : 0, tag: homeSteal ? t - tag : undefined, skin: skins.thrower })
  const receiver = homeSteal ? source : drawFielder(ctx, bag.x - 8 * f * s, bag.y - s, s, f,
    0, t - catchAt, -Infinity, "throw", jersey, cap, trim, { cover: true, tag: t - tag, skin: skins.receiver })
  if (!homeSteal && t >= release && t < catchAt) {
    const q = (t - release) / (catchAt - release)
    const sx = origin.x + dir * 13 * s
    const sy = origin.y - 29 * s
    ctx.beginPath()
    ctx.arc(sx + (receiver.glove.x - sx) * q,
      sy + (receiver.glove.y - sy) * q - 10 * s * Math.sin(q * Math.PI), 3 * s, 0, Math.PI * 2)
    ctx.fillStyle = "#fff29a"
    ctx.fill()
  }
  const progress = runProgress((t - (steal ? 0 : 170)) / (arrival - (steal ? 0 : 170)))
  const slide = clamp((progress - (steal ? 0.74 : 0.42)) / (steal ? 0.26 : 0.58))
  drawRunner(ctx, start.x + (bag.x - start.x) * progress, start.y + (bag.y - start.y) * progress,
    s, { x: bag.x - start.x, y: bag.y - start.y }, progress * (steal ? 84 : 36),
    slide ? (steal ? "slide" : "dive") : progress ? "run" : "stand", offense, accent,
    t >= call ? (out ? "#ff856c" : "#66ffa1") : undefined, t - arrival, { slideT: slide, cap: offenseCap, skin: skins.runner })
  drawUmpire(ctx, bag.x - f * 38 * s, bag.y - 23 * s, 1.15 * s / 5.2, out ? "out" : "safe", t - call, true)
  ctx.textAlign = "center"
  ctx.font = `bold ${10 * s}px sans-serif`
  ctx.fillStyle = t < call ? "#fff" : out ? "#ff9579" : "#7cffb4"
  const action = steal ? "STEAL" : "PICKOFF"
  const label = steal ? (out ? "CAUGHT STEALING" : "STOLEN BASE") : out ? "PICKOFF OUT" : "PICKOFF SAFE"
  ctx.fillText(`${t < call ? action : label}  ·  ${event.runner}  ·  ${base.toUpperCase()}`, x, 17 * s, w - 16)
  ctx.restore()
}

import PlayResult from "./PlayResult"
import { drawFielder } from "./fielderSprite"
import { useEffect, useRef } from "react"
import type { SwingInfo } from "./StrikeZoneView"
import { drawUmpire } from "./umpireSprite"
import { FIELDER_SPOTS, fenceDistance, isGrounder, planPlay, type Point } from "./fieldPlay"
import { drawRunner, runProgress } from "./runnerSprite"
import { CALLS, sfx } from "./ballSound"

export type BallTraj = [number, number, number][]  // [x, y, z] engine feet

export type BaseName = "home" | "first" | "second" | "third"
export type RunnerAdvance = {
  runner: string
  from: BaseName
  to: BaseName
  result: "safe" | "out" | "scored" | "held"
}

type Props = {
  traj: BallTraj
  exitVelo: number
  launchAngle: number
  sprayAngle: number
  result?: string
  swing?: SwingInfo | null
  defenders?: Partial<Record<string, string>>
  /** Position of the fielder the record says handled the ball. */
  fielderCode?: string
  bases?: { first: string | null; second: string | null; third: string | null }
  runnerAdvances?: RunnerAdvance[]
  fielderColor?: string
  fielderSecondaryColor?: string
  fielderAccentColor?: string
  runnerColor?: string
  runnerAccentColor?: string
}

type LabelMeta = { text: string; color: string; shadow: string }
type Fielder = {
  code: string
  role: string
  name: string
  start: Point
  target: Point
  active: boolean
  catchAt?: number
  throwAt?: number
  face?: number
}

function resultLabel(result: string, outsOnPlay = 0): { main: LabelMeta; isHit: boolean } | null {
  // The raw result text is just "grounds out" whether it's a routine out or
  // a double/triple play — the multi-out plays only show up by counting how
  // many runners were actually retired, so that takes priority over the
  // per-batted-ball-type text below.
  if (outsOnPlay >= 3) return { main: { text: "TRIPLE PLAY", color: "#f87171", shadow: "#7f1d1d" }, isHit: false }
  if (outsOnPlay >= 2) return { main: { text: "DOUBLE PLAY", color: "#f97316", shadow: "#78350f" }, isHit: false }
  const r = result.toLowerCase()
  if (r.includes("home run"))               return { main: { text: "HOME RUN",        color: "#fbbf24", shadow: "#78350f" }, isHit: true }
  if (r.includes("triple"))                 return { main: { text: "TRIPLE",           color: "#34d399", shadow: "#064e3b" }, isHit: true }
  if (r.includes("double"))                 return { main: { text: "DOUBLE",           color: "#60a5fa", shadow: "#1e3a8a" }, isHit: true }
  if (r.includes("bunt single") || r.includes("beats out")) return { main: { text: "BUNT SINGLE", color: "#e2e8f0", shadow: "#1f2937" }, isHit: true }
  if (r.includes("single"))                 return { main: { text: "SINGLE",           color: "#e2e8f0", shadow: "#1f2937" }, isHit: true }
  if (r.includes("grounds out"))            return { main: { text: "GROUND OUT",       color: "#94a3b8", shadow: "#0f172a" }, isHit: false }
  if (r.includes("flies out"))              return { main: { text: "FLY OUT",          color: "#94a3b8", shadow: "#0f172a" }, isHit: false }
  if (r.includes("infield fly"))            return { main: { text: "INFIELD FLY",      color: "#94a3b8", shadow: "#0f172a" }, isHit: false }
  if (r.includes("sacrifice") || r.includes("squeeze")) return { main: { text: "SAC BUNT",  color: "#94a3b8", shadow: "#0f172a" }, isHit: false }
  if (r.includes("fielder's choice"))       return { main: { text: "FIELDER'S CHOICE", color: "#94a3b8", shadow: "#0f172a" }, isHit: false }
  if (r.includes("error"))                  return { main: { text: "REACH ON ERROR",   color: "#fbbf24", shadow: "#78350f" }, isHit: false }
  return null
}

function easeOutCubic(x: number) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)
}

function easeInOutCubic(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function pointLerp(a: Point, b: Point, t: number): Point {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z ?? 0, b.z ?? 0, t),
  }
}

function distance(a: Point, b: Point) {
  const dz = (a.z ?? 0) - (b.z ?? 0)
  return Math.hypot(a.x - b.x, a.y - b.y, dz)
}

function shortName(name: string) {
  const parts = name.trim().split(/\s+/)
  return parts.length > 1 ? parts.at(-1)! : name
}

// Ordered path of base points a runner travels between two bases, following
// the diamond (never cutting across the infield). Reaching "home" from any
// occupied base always means completing the circuit forward, not returning
// to the batter's box.
function basePathPoints(
  from: BaseName,
  to: BaseName,
  basePoints: Record<BaseName, Point>,
): Point[] {
  const order: BaseName[] = ["home", "first", "second", "third"]
  const fromIdx = order.indexOf(from)
  const toIdx = to === "home" && from !== "home" ? 4 : order.indexOf(to)
  const path: Point[] = []
  for (let i = fromIdx; i <= toIdx; i++) {
    path.push(basePoints[order[i % 4]])
  }
  return path
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string, stroke = "#ffffff") {
  ctx.beginPath()
  ctx.moveTo(x, y - size)
  ctx.lineTo(x + size, y)
  ctx.lineTo(x, y + size)
  ctx.lineTo(x - size, y)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.5
  ctx.stroke()
}

// Position along a base-running path at time fraction t (0-1), following
// the path's actual segments rather than a straight line to the target.
function pointAlongPath(path: Point[], lens: number[], totalLen: number, t: number): Point {
  if (path.length === 0) return { x: 0, y: 0 }
  if (path.length === 1 || totalLen <= 0) return path[0]
  const dist = Math.max(0, Math.min(1, t)) * totalLen
  let seg = path.length - 2
  for (let i = 1; i < lens.length; i++) {
    if (lens[i] >= dist) { seg = i - 1; break }
  }
  const segLen = lens[seg + 1] - lens[seg]
  const frac = segLen > 0 ? (dist - lens[seg]) / segLen : 0
  return pointLerp(path[seg], path[Math.min(seg + 1, path.length - 1)], frac)
}

const RUNNER_SPEED_FT_PER_S = 26 // pace for runners already on base (not the batter's primary path)

// Same red/green language GameDetails already uses for CAUGHT STEALING vs
// STOLEN BASE — reused here so a runner reads as out or safe at a glance
// instead of every runner rendering in the same offense color regardless
// of outcome.
const OUT_COLOR = "#ef4444"
const SAFE_COLOR = "#22c55e"

export default function FieldView({
  traj,
  exitVelo,
  launchAngle,
  sprayAngle,
  result,
  swing,
  defenders = {},
  fielderCode,
  bases,
  runnerAdvances = [],
  fielderColor = "#1d4ed8",
  fielderSecondaryColor = "#1e293b",
  fielderAccentColor = "#e0f2fe",
  runnerColor = "#dc2626",
  runnerAccentColor = "#ffffff",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animIdRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const raw: Point[] = traj.map(([x, y, z]) => ({ x, y, z }))
    if (raw.length < 2) return

    const plan = planPlay(raw, result ?? "", fielderCode)
    const points = plan.air
    const landPt = plan.land
    const caught = plan.kind === "caught"
    const grounder = isGrounder(result ?? "", launchAngle)

    const fielders: Fielder[] = Object.entries(FIELDER_SPOTS).map(([code, pos]) => ({
      code,
      role: code,
      name: defenders[code] ?? code,
      start: pos,
      target: pos,
      active: false,
    }))

    const segLens = [0]
    for (let i = 1; i < points.length; i++) segLens.push(segLens[i - 1] + distance(points[i], points[i - 1]))
    const totalLen = segLens[segLens.length - 1]
    const firstBase = { x: 63.6, y: 63.6 }
    const primary = fielders.find((f) => f.code === plan.fielder)!
    primary.active = true
    primary.target = plan.fielderTo

    for (const f of fielders) {
      if (f === primary) continue
      const supportT = f.code === "P" || f.code === "C" ? 0.22 : 0.13
      f.target = pointLerp(f.start, landPt, supportT)
    }

    const hitR = (result ?? "").toLowerCase()
    const home = { x: 0, y: 0 }
    const secondBase = { x: 0, y: 127.3 }
    const thirdBase = { x: -63.6, y: 63.6 }
    let hitRunPath: Point[] = []
    if      (hitR.includes("home run")) hitRunPath = [home, firstBase, secondBase, thirdBase, home]
    else if (hitR.includes("triple"))   hitRunPath = [home, firstBase, secondBase, thirdBase]
    else if (hitR.includes("double"))   hitRunPath = [home, firstBase, secondBase]
    else if (hitR.includes("single") || hitR.includes("beats out") || hitR.includes("error") || hitR.includes("fielder's choice")) hitRunPath = [home, firstBase]

    const hitRunLens = [0]
    for (let i = 1; i < hitRunPath.length; i++) hitRunLens.push(hitRunLens[i - 1] + distance(hitRunPath[i], hitRunPath[i - 1]))
    const totalHitRunLen = hitRunLens[hitRunLens.length - 1] || 0
    const hitRunMs = totalHitRunLen > 0 ? (totalHitRunLen / (hitR.includes("home run") ? 18 : 24)) * 1000 : 0
    const airMs = Math.min(grounder ? 900 : 1800, Math.max(520, totalLen * (grounder ? 4.2 : 3.5)))
    const rollFt = plan.pickup ? distance(landPt, plan.pickup) : 0
    const rollMs = rollFt > 1 ? Math.min(1100, Math.max(300, rollFt * 7)) : 0
    // when the fielder has the ball: everything after it (throws, tag-ups) waits for this
    const flightMs = airMs + rollMs
    if (plan.kind !== "homer") primary.catchAt = flightMs

    // Runners already on base run their own path (from → to, following the
    // diamond) instead of sitting still — the batter's path above is
    // handled separately since it's tied to the primary fielder's throw.
    const basePoints: Record<BaseName, Point> = { home, first: firstBase, second: secondBase, third: thirdBase }
    // Every base an out is *actually recorded* at this play, in the order
    // runnerAdvances lists them (the lead runner's force/tag first, then
    // any relay for a double play). Deliberately not seeded from throwTo —
    // that field is where the defense *aimed* the throw, which fires even
    // on a routine backup throw or a missed attempt where the runner ends
    // up safe. Drawing a throw there regardless of outcome made clean hits
    // look like the defense was in a close, possibly-losing race at a base
    // nobody was ever out at. Capped at two legs; triple plays just show
    // the first two throws rather than a third relay.
    const outTargets: BaseName[] = []
    for (const advance of runnerAdvances) {
      // the batter's own out on a caught ball is listed as home to home: no throw for that
      if (advance.from === "home" && advance.to === "home") continue
      if (advance.result === "out" && !outTargets.includes(advance.to)) outTargets.push(advance.to)
    }
    // Fall back to the routine 1st-base putout when the play carries no
    // explicit throw target — most plain groundouts don't bother recording
    // one, but they're still an out that needs a throw drawn.
    if (outTargets.length === 0 && plan.kind === "ground" && hitRunPath.length === 0) outTargets.push("first")
    // A caught fly with a runner tagging up (a sacrifice fly, or a runner moving
    // up a base) records no out, but the outfielder still throws to the base the
    // runner is taking: home first, then third, then second.
    let tagUpThrow = false
    if (outTargets.length === 0 && caught) {
      const moved = runnerAdvances.filter((advance) => advance.from !== "home" && advance.to !== advance.from && advance.result !== "out")
      const target = (["home", "third", "second"] as BaseName[]).find((base) => moved.some((advance) => advance.to === base))
      if (target) {
        outTargets.push(target)
        tagUpThrow = true
      }
    }
    // Whether the batter specifically is the one retired at first — used to
    // color their run to first red/green instead of always the neutral
    // offense color.
    const batterOutAtFirst = !caught && outTargets.includes("first")
    const batterSafeAtFirst = grounder && !batterOutAtFirst && /single|beats out|error|fielder's choice/.test((result ?? "").toLowerCase())
    const THROW_SPEED_FT_PER_S = 150
    const THROW_REACTION_MS = 140
    const LONG_THROW_FT = 180
    // When the play is a hit but a *different* runner is thrown out
    // advancing an extra base, the routine reaction delay had the fielder's
    // throw start almost immediately after the catch — reading as the ball
    // beating the batter to the bag on what's supposed to be a clean hit.
    // Holding the throw back longer here lets the single/double itself
    // register first, then plays out the separate extra-base gamble after.
    const isHitWithExtraOut = hitRunPath.length > 0 && outTargets.length > 0
    const HIT_WITH_OUT_REACTION_MS = 900
    // The runner leaves on the catch, so the throw goes a beat later
    const TAG_UP_REACTION_MS = 420
    // A throw longer than an infielder's routine range is relayed through a
    // cutoff man roughly two-thirds of the way in, rather than one throw
    // flying the entire distance — same as a real outfield assist.
    const splitLongThrow = (from: Point, to: Point): Point[] =>
      distance(from, to) > LONG_THROW_FT ? [from, pointLerp(from, to, 0.6), to] : [from, to]
    const throwSegments: { thrower: Fielder; receiver: Fielder; startMs: number; durMs: number; base: BaseName; endsLeg: boolean }[] = []
    {
      let cursor = isHitWithExtraOut ? HIT_WITH_OUT_REACTION_MS : tagUpThrow ? TAG_UP_REACTION_MS : THROW_REACTION_MS
      let thrower = primary
      let legOrigin = primary.target
      for (const base of outTargets.slice(0, 2)) {
        const legTarget = basePoints[base]
        const hops = splitLongThrow(legOrigin, legTarget)
        for (let i = 0; i < hops.length - 1; i++) {
          const from = hops[i]
          const to = hops[i + 1]
          const durMs = Math.max(260, (distance(from, to) / THROW_SPEED_FT_PER_S) * 1000)
          // Assign coverage once per play, preserving the recorded throw timeline.
          const preferred = to === firstBase ? "1B" : to === thirdBase ? "3B" : to === home ? "C" : ""
          const available = fielders.filter(f => f.catchAt == null && f !== thrower)
          const receiver = available.find(f => f.code === preferred)
            ?? available.reduce((a, b) => distance(a.start, to) < distance(b.start, to) ? a : b)
          thrower.throwAt = flightMs + cursor
          thrower.face = Math.sign(to.x - from.x) || 1
          receiver.catchAt = thrower.throwAt + durMs
          receiver.face = -thrower.face
          receiver.target = { x: to.x + Math.sign(to.x || -thrower.face) * 19, y: to.y + 10 }
          throwSegments.push({ thrower, receiver, startMs: cursor, durMs, base, endsLeg: i === hops.length - 2 })
          thrower = receiver
          cursor += durMs + THROW_REACTION_MS
        }
        legOrigin = legTarget
      }
    }
    // "6-4-3": who handled the ball, in scorebook numbers, shown as the relay happens
    const SCORE_NUMBER: Record<string, string> = { P: "1", C: "2", "1B": "3", "2B": "4", "3B": "5", SS: "6", LF: "7", CF: "8", RF: "9" }
    const relayChain = throwSegments.length >= 2 && !tagUpThrow
      ? [throwSegments[0].thrower, ...throwSegments.map((seg) => seg.receiver)].map((f) => SCORE_NUMBER[f.code] ?? f.code)
      : []
    const throwSegmentsFinishMs = throwSegments.length
      ? throwSegments[throwSegments.length - 1].startMs + throwSegments[throwSegments.length - 1].durMs
      : 0
    // The batter reaches first just after the throw on an out, just before it otherwise
    const firstArrivalMs = outTargets[0] === "first" ? throwSegmentsFinishMs : 0
    const runnerMs = grounder ? flightMs + (batterOutAtFirst && firstArrivalMs ? firstArrivalMs + 220 : 900) : 0
    const extraRunners = runnerAdvances
      .filter((advance) => advance.from !== "home")
      .map((advance) => {
        const path = basePathPoints(advance.from, advance.to, basePoints)
        const lens = [0]
        for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + distance(path[i], path[i - 1]))
        const totalDist = lens[lens.length - 1] || 0
        const durationMs = Math.max(260, (totalDist / RUNNER_SPEED_FT_PER_S) * 1000)
        const startAtMs = grounder ? Math.max(0, flightMs - 150) : caught ? flightMs + 150 : 280
        return { advance, path, lens, totalDist, durationMs, startAtMs, finishAtMs: startAtMs + durationMs }
      })
    const extraRunnersFinishMs = extraRunners.reduce((max, r) => Math.max(max, r.finishAtMs), 0)

    const totalAnimMs = flightMs + Math.max(runnerMs, hitRunMs + 280, extraRunnersFinishMs, throwSegmentsFinishMs) + 1500
    const start = performance.now()
    let lastRender = 0

    // Sounds on the play's own clock: gloves taking the ball, slides, the crowd
    const sounds: number[] = []
    const at = (ms: number, play: () => void) => void sounds.push(window.setTimeout(play, Math.max(0, ms)))
    if (plan.kind !== "homer") at(flightMs, () => sfx("glove", grounder ? 76 : 80))
    for (const { receiver } of throwSegments) at(receiver.catchAt!, () => sfx("glove", 92))
    // The umpire names the hit as its banner comes up
    const banner = resultLabel(result ?? "", runnerAdvances.filter((a) => a.result === "out").length)?.main.text
    if (banner && banner in CALLS) at(350, () => sfx("call", undefined, CALLS[banner as keyof typeof CALLS]))
    if (hitR.includes("home run")) at(airMs * 0.55, () => sfx("cheer", 1))
    else if (hitRunPath.length === 3 || hitRunPath.length === 4) at(hitRunMs + 200, () => sfx("slide"))
    for (const runner of extraRunners) {
      const { advance } = runner
      if (advance.result === "held" || runner.totalDist <= 0) continue
      if (advance.to === "home" && advance.result !== "out") at(runner.finishAtMs, () => sfx("cheer", 0.45))
      else if (advance.to !== "first") at(runner.finishAtMs - 120, () => sfx("slide"))
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
    resizeObserver?.observe(canvas)
    resize()

    const render = (now: number) => {
      animIdRef.current = requestAnimationFrame(render)
      const elapsed = now - start
      const minInterval = elapsed > totalAnimMs ? 1000 : 15
      if (now - lastRender < minInterval) return
      lastRender = now

      const w = canvas.clientWidth || 854
      const h = canvas.clientHeight || 480
      const scale = Math.min(w / 600, (h - 60) / 440)
      const cx = w / 2
      const homeY = h - 54
      const project = (p: Point) => ({ x: cx + p.x * scale, y: homeY - p.y * scale })

      ctx.clearRect(0, 0, w, h)
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, "#0f172a")
      bg.addColorStop(0.48, "#14532d")
      bg.addColorStop(1, "#0f3f2c")
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      // Outfield grass and wall, 330 ft down the lines and 400 ft to center
      const wall = Array.from({ length: 25 }, (_, i) => {
        const angle = (i / 24 - 0.5) * (Math.PI / 2)
        const feet = fenceDistance(angle)
        return project({ x: Math.sin(angle) * feet, y: Math.cos(angle) * feet })
      })
      ctx.beginPath()
      ctx.moveTo(cx, homeY)
      for (const p of wall) ctx.lineTo(p.x, p.y)
      ctx.closePath()
      ctx.fillStyle = "#166534"
      ctx.fill()

      ctx.save()
      ctx.strokeStyle = "rgba(255,255,255,0.34)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(wall[0].x, wall[0].y)
      ctx.lineTo(cx, homeY)
      ctx.lineTo(wall[wall.length - 1].x, wall[wall.length - 1].y)
      ctx.stroke()
      ctx.restore()

      ctx.beginPath()
      wall.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.strokeStyle = "rgba(96,165,250,0.8)"
      ctx.lineWidth = 4
      ctx.stroke()

      const mound = project({ x: 0, y: 60.5 })
      const base1 = project(firstBase)
      const base2 = project(secondBase)
      const base3 = project(thirdBase)
      ctx.beginPath()
      ctx.moveTo(cx, homeY)
      ctx.lineTo(base1.x, base1.y)
      ctx.lineTo(base2.x, base2.y)
      ctx.lineTo(base3.x, base3.y)
      ctx.closePath()
      ctx.fillStyle = "#78350f"
      ctx.globalAlpha = 0.86
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = "rgba(255,255,255,0.28)"
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(mound.x, mound.y, 9 * scale, 0, Math.PI * 2)
      ctx.fillStyle = "#92400e"
      ctx.fill()
      drawDiamond(ctx, base1.x, base1.y, 5 * scale, "#ffffff")
      drawDiamond(ctx, base2.x, base2.y, 5 * scale, "#ffffff")
      drawDiamond(ctx, base3.x, base3.y, 5 * scale, "#ffffff")
      drawDiamond(ctx, cx, homeY, 4.5 * scale, "#ffffff")

      const flightT = Math.min(1, elapsed / airMs)
      const targetLen = flightT * totalLen
      let seg = 0
      for (let i = 1; i < segLens.length; i++) {
        if (segLens[i] >= targetLen) { seg = i - 1; break }
        seg = i - 1
      }
      const segT = segLens[seg + 1] > segLens[seg] ? (targetLen - segLens[seg]) / (segLens[seg + 1] - segLens[seg]) : 0
      // after it comes down, a ball on the ground rolls on to the fielder
      const rolling = plan.pickup && rollMs > 0 && elapsed > airMs
      const ballPos = rolling
        ? pointLerp(landPt, plan.pickup!, easeOutCubic((elapsed - airMs) / rollMs))
        : pointLerp(points[seg], points[Math.min(seg + 1, points.length - 1)], segT)
      const activeFielderT = easeInOutCubic((elapsed / flightMs - 0.08) / 0.9)
      const sizeOf = (f: Fielder) => Math.max(0.52, scale * (f.active || f.catchAt != null ? 1.1 : 1.02))
      const facing = (f: Fielder) => f.face ?? (Math.sign(f.target.x - f.start.x) || 1)
      const progressOf = (f: Fielder) => f.active ? activeFielderT
        : f.catchAt == null ? activeFielderT * 0.68 : easeInOutCubic(elapsed / (f.catchAt - 150))
      const fielderNow = new Map<string, Point>()
      for (const f of fielders) {
        fielderNow.set(f.code, pointLerp(f.start, f.target, progressOf(f)))
      }

      const primaryNow = fielderNow.get(primary.code) ?? primary.start
      const primaryScreen = project(primaryNow)
      const targetScreen = project(primary.target)
      ctx.setLineDash([5, 5])
      ctx.strokeStyle = "rgba(250,204,21,0.78)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(primaryScreen.x, primaryScreen.y)
      ctx.lineTo(targetScreen.x, targetScreen.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(targetScreen.x, targetScreen.y, 11 * scale * (1 + Math.sin(elapsed * 0.012) * 0.08), 0, Math.PI * 2)
      ctx.strokeStyle = "rgba(250,204,21,0.72)"
      ctx.lineWidth = 2
      ctx.stroke()

      for (const f of fielders) {
        const p = project(fielderNow.get(f.code) ?? f.start)
        const t = progressOf(f)
        const moving = f.active || f.catchAt != null ? t : t / 0.68
        const stride = Math.sin(distance(f.start, f.target) * t * 0.44) * Math.sin(moving * Math.PI)
        drawFielder(ctx, p.x, p.y, sizeOf(f), facing(f), stride,
          elapsed - (f.catchAt ?? Infinity), elapsed - (f.throwAt ?? Infinity),
          f === primary ? (caught ? "fly" : "ground") : "throw",
          fielderColor, fielderSecondaryColor, fielderAccentColor,
          { phase: distance(f.start, f.target) * t * 0.44, run: Math.sin(moving * Math.PI) })
      }

      for (const { base, occupied, pos } of [
        { base: "first" as const, occupied: !!bases?.first, pos: firstBase },
        { base: "second" as const, occupied: !!bases?.second, pos: secondBase },
        { base: "third" as const, occupied: !!bases?.third, pos: thirdBase },
      ]) {
        if (!occupied) continue
        // A runner who's advancing this play runs their own path once their
        // start time comes up; otherwise (or before that) they sit at base.
        const runner = extraRunners.find((r) => r.advance.from === base)
        const runnerT = runner ? (elapsed - runner.startAtMs) / runner.durationMs : 0
        const progress = runProgress(runnerT)
        const at = (q: number) => runner ? pointAlongPath(runner.path, runner.lens, runner.totalDist, q) : pos
        const moving = !!runner && runnerT > 0 && runnerT < 1 && runner.totalDist > 0
        const p = project(moving || runnerT >= 1 ? at(progress) : pos)
        // Stay in team colors while still in motion — the red/out or
        // green/safe ring only appears once the runner has reached the base
        // and the call is made. "held" means nothing happened, so no call.
        const called = runner && runnerT >= 1 && runner.advance.result !== "held"
        // Every base but first is slid into when the play there is close
        const slides = !!runner && runner.totalDist > 0 && runner.advance.to !== "first" && runner.advance.result !== "held"
        const arriving = runner ? progress > 1 - 16 / Math.max(16, runner.totalDist) : false
        const ahead = project(at(Math.min(1, progress + 0.02)))
        const behind = project(at(Math.max(0, progress - 0.02)))
        drawRunner(
          ctx, p.x, p.y, 1.18 * scale,
          { x: ahead.x - behind.x, y: ahead.y - behind.y },
          runner ? progress * runner.totalDist : 0,
          slides && arriving ? "slide" : moving ? "run" : "stand",
          runnerColor, runnerAccentColor,
          called ? (runner.advance.result === "out" ? OUT_COLOR : SAFE_COLOR) : undefined,
          runner ? elapsed - runner.finishAtMs : 0,
        )
      }

      for (const f of fielders) {
        const p = project(fielderNow.get(f.code) ?? f.start)
        ctx.font = `700 ${Math.max(9, 10 * scale)}px sans-serif`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const label = shortName(f.name || f.role).slice(0, 10)
        const labelW = Math.min(70, Math.max(22, ctx.measureText(label).width + 10))
        const above = p.y - 32 * sizeOf(f) - 10
        const labelY = above < 9 ? p.y + 14 : above
        ctx.fillStyle = "rgba(15,23,42,0.82)"
        ctx.beginPath()
        ctx.roundRect(p.x - labelW / 2, labelY - 8, labelW, 16, 7)
        ctx.fill()
        ctx.fillStyle = "#ffffff"
        ctx.fillText(label, p.x, labelY + 0.5)
      }

      const trailEnd = Math.max(1, Math.min(points.length - 1, seg + 1))
      ctx.beginPath()
      for (let i = 0; i <= trailEnd; i++) {
        const p = project(points[i])
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      if (rolling) {
        const p = project(ballPos)
        ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = "rgba(254,240,138,0.72)"
      ctx.lineWidth = 3
      ctx.stroke()

      if (primary.catchAt == null || elapsed < primary.catchAt) {
        const ballScreen = project(ballPos)
        const ballHeight = ballPos.z ?? 0
        const shadowScale = Math.max(0.45, 1 - ballHeight / 170)
        ctx.beginPath()
        ctx.ellipse(ballScreen.x, ballScreen.y + 5 * scale, 6 * scale * shadowScale, 3 * scale * shadowScale, 0, 0, Math.PI * 2)
        ctx.fillStyle = "rgba(0,0,0,0.32)"
        ctx.fill()
        ctx.beginPath()
        const approach = primary.catchAt == null ? 0 : Math.max(0, 1 - (flightMs - elapsed) / 160)
        const height = Math.min(42, ballHeight * scale * 0.26)
        ctx.arc(ballScreen.x + approach * facing(primary) * sizeOf(primary) * (caught ? 9 : 12),
          ballScreen.y - height * (1 - approach) - approach * sizeOf(primary) * (caught ? 29 : 2),
          5 * scale, 0, Math.PI * 2)
        ctx.fillStyle = "#fef08a"
        ctx.shadowColor = "rgba(250,204,21,0.85)"
        ctx.shadowBlur = 14
        ctx.fill()
        ctx.shadowBlur = 0
      }

      if (elapsed >= airMs) {
        const land = project(landPt)
        const ft = Math.min(1, (elapsed - airMs) / 500)
        ctx.beginPath()
        ctx.arc(land.x, land.y, 10 * scale * (1 + ft * 0.9), 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(254,240,138,${0.8 * (1 - ft * 0.35)})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      // the batter runs from contact, not from when the ball is fielded
      if (grounder || elapsed > flightMs) {
        const playElapsed = elapsed - flightMs

        if (grounder) {
          const runnerT = Math.min(1, elapsed / runnerMs)
          const progress = runProgress(runnerT)
          const runner = project(pointLerp(home, firstBase, progress))
          const goal = project(firstBase)
          const from = project(home)
          drawRunner(
            ctx, runner.x, runner.y, 1.18 * scale,
            { x: goal.x - from.x, y: goal.y - from.y },
            progress * distance(home, firstBase),
            runnerT >= 1 ? "stand" : "run",
            runnerColor, runnerAccentColor,
            runnerT >= 1 ? (batterOutAtFirst ? OUT_COLOR : SAFE_COLOR) : undefined,
          )
        }

        // Throws that record an out — a routine single throw, a long
        // outfield assist relayed through a cutoff man, or the two legs of
        // a double play. Works the same whether the batted ball was a
        // grounder or a fly/liner caught for an out.
        for (const seg of throwSegments) {
          if (playElapsed < seg.startMs) continue
          const t = easeInOutCubic(Math.min(1, Math.max(0, playElapsed - seg.startMs) / seg.durMs))
          const release = project(seg.thrower.target)
          const glove = project(seg.receiver.target)
          release.x += 13 * facing(seg.thrower) * sizeOf(seg.thrower)
          release.y -= 29 * sizeOf(seg.thrower)
          glove.x += 9 * facing(seg.receiver) * sizeOf(seg.receiver)
          glove.y -= 13 * sizeOf(seg.receiver)
          ctx.beginPath()
          ctx.moveTo(release.x, release.y)
          ctx.lineTo(glove.x, glove.y)
          ctx.strokeStyle = t > 0 && t < 1 ? "rgba(255,255,255,0.8)" : "rgba(254,240,138,0.45)"
          ctx.lineWidth = t > 0 && t < 1 ? 2.5 : 2
          ctx.stroke()
          if (t >= 1) continue
          const throwScreen = pointLerp(release, glove, t)
          ctx.beginPath()
          ctx.arc(throwScreen.x, throwScreen.y - Math.sin(t * Math.PI) * 16 * scale, 4.5 * scale, 0, Math.PI * 2)
          ctx.fillStyle = "#fef08a"
          ctx.fill()
        }
      }

      // The umpire stands just outside the bag he is judging
      const umpireScale = Math.max(0.16, 1.15 * scale / 5.2)
      const umpireSpot = (base: BaseName, at: { x: number; y: number }) => {
        const gap = 30 * scale
        if (base === "first") return { x: at.x + gap, y: at.y - 2 * scale }
        if (base === "third") return { x: at.x - gap, y: at.y - 2 * scale }
        if (base === "second") return { x: at.x, y: at.y - gap * 0.9 }
        return { x: at.x, y: at.y + gap * 0.5 }
      }
      // A batter beating the throw (infield hit, error, fielder's choice) is called safe at first
      if (batterSafeAtFirst) {
        const since = elapsed - runnerMs
        if (since >= 0 && since <= 1300) {
          const at = project(firstBase)
          const spot = umpireSpot("first", at)
          drawUmpire(ctx, spot.x, spot.y, umpireScale, "safe", since, true)
        }
      }

      // Each completed leg of the relay stamps an OUT on its base, and the chain of
      // fielders (6-4-3) builds up along the top as the ball moves.
      if (!tagUpThrow && (grounder || elapsed > flightMs)) {
        const playElapsed = elapsed - flightMs
        let outNo = 0
        for (const seg of throwSegments) {
          if (!seg.endsLeg) continue
          outNo += 1
          const since = playElapsed - (seg.startMs + seg.durMs)
          if (since < 0 || since > 1500) continue
          const at = project(basePoints[seg.base])
          const k = Math.min(1, since / 260)
          const fade = since < 1100 ? 1 : 1 - (since - 1100) / 400
          ctx.save()
          ctx.globalAlpha = fade
          ctx.strokeStyle = OUT_COLOR
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(at.x, at.y, (10 + 26 * k) * scale * 1.1, 0, Math.PI * 2)
          ctx.globalAlpha = fade * (1 - k * 0.6)
          ctx.stroke()
          ctx.globalAlpha = fade
          const label = outTargets.length >= 2 ? `OUT ${outNo}` : "OUT"
          ctx.font = `800 ${Math.round(13 * Math.max(1, scale * 1.1))}px "Barlow Condensed", sans-serif`
          const tw = ctx.measureText(label).width + 16
          const ty = at.y - 34 * scale * 1.1 - k * 6
          ctx.fillStyle = OUT_COLOR
          ctx.beginPath()
          ctx.roundRect(at.x - tw / 2, ty - 11, tw, 22, 6)
          ctx.fill()
          ctx.fillStyle = "#ffffff"
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          ctx.fillText(label, at.x, ty + 1)
          ctx.restore()
          const spot = umpireSpot(seg.base, at)
          drawUmpire(ctx, spot.x, spot.y, umpireScale, "out", since, true)
        }
        if (relayChain.length) {
          const done = throwSegments.filter((seg) => playElapsed >= seg.startMs + seg.durMs).length
          const shown = relayChain.slice(0, Math.max(1, done + 1)).join(" - ")
          ctx.save()
          ctx.font = `800 ${Math.round(26 * Math.max(0.9, Math.min(1.3, scale)))}px "Barlow Condensed", sans-serif`
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          const pw = ctx.measureText(relayChain.join(" - ")).width + 36
          const py = 34
          ctx.fillStyle = "rgba(0,0,0,0.62)"
          ctx.beginPath()
          ctx.roundRect(w / 2 - pw / 2, py - 20, pw, 40, 10)
          ctx.fill()
          ctx.fillStyle = "#fef08a"
          ctx.textAlign = "left"
          ctx.fillText(shown, w / 2 - pw / 2 + 18, py + 1)
          ctx.restore()
        }
      }

      if (!grounder && hitRunPath.length > 1) {
        const runElapsed = Math.max(0, elapsed - 280)
        if (runElapsed > 0) {
          const runT = Math.min(1, runElapsed / hitRunMs)
          const progress = runProgress(runT)
          const at = (q: number) => pointAlongPath(hitRunPath, hitRunLens, totalHitRunLen, q)
          const runner = project(at(progress))
          const ahead = project(at(Math.min(1, progress + 0.01)))
          const behind = project(at(Math.max(0, progress - 0.01)))
          // Doubles and triples end in a slide; a single or a homer does not
          const slides = hitRunPath.length === 3 || hitRunPath.length === 4
          const arriving = progress > 1 - 16 / Math.max(16, totalHitRunLen)
          drawRunner(
            ctx, runner.x, runner.y, 1.18 * scale,
            { x: ahead.x - behind.x, y: ahead.y - behind.y },
            progress * totalHitRunLen,
            slides && arriving ? "slide" : runT >= 1 ? "stand" : "run",
            runnerColor, runnerAccentColor,
            // A categorized hit (single/double/triple/HR) is always safe.
            runT >= 1 ? SAFE_COLOR : undefined,
            runElapsed - hitRunMs,
          )
        }
      }
    }

    animIdRef.current = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animIdRef.current)
      resizeObserver?.disconnect()
      sounds.forEach(window.clearTimeout)
    }
  }, [bases, defenders, fielderCode, launchAngle, result, traj, runnerAdvances, fielderColor, fielderSecondaryColor, fielderAccentColor, runnerColor, runnerAccentColor])

  const outsOnPlay = runnerAdvances.filter((a) => a.result === "out").length
  const rl = result ? resultLabel(result, outsOnPlay) : null
  // A hit can still cost the defense an out — a runner already on base
  // gambling for an extra one and getting thrown out. That's a real,
  // common play, but showing only "SINGLE" right before the half-inning
  // ends on it reads as a non sequitur without calling out who was out.
  const outOnPlay = runnerAdvances.find((a) => a.result === "out")

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="block h-full w-full bg-slate-900" />
      {rl && (
        <PlayResult
          field
          label={rl.main.text}
          color={rl.main.color}
          shadow={rl.main.shadow}
          out={rl.isHit && outOnPlay ? `${shortName(outOnPlay.runner)} out at ${outOnPlay.to}` : undefined}
          swing={swing && !["FOUL", "MISS", "MEET"].includes(swing.detail) ? swing : null}
        />
      )}
      <div className="absolute bottom-2 md:bottom-0 left-1/2 -translate-x-1/2 flex gap-4 text-[10px] font-mono text-gray-300 bg-black/50 px-3 py-1 md:py-0.5 rounded-full">
        <span>EV <span className="text-yellow-300">{exitVelo.toFixed(0)} mph</span></span>
        <span>LA <span className="text-yellow-300">{launchAngle > 0 ? "+" : ""}{launchAngle.toFixed(0)}°</span></span>
        <span>{sprayAngle > 0 ? "Pull" : "Oppo"} <span className="text-yellow-300">{Math.abs(sprayAngle).toFixed(0)}°</span></span>
      </div>
    </div>
  )
}

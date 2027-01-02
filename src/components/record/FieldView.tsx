import { fenceDistance, parkFor, outfieldLayout, type FencePost } from "./ballparks.ts"
import PlayResult from "./PlayResult"
import { drawFielder } from "./fielderSprite"
import { useEffect, useRef } from "react"
import type { PitcherReaction } from "./swingMotion"
import type { SwingInfo } from "./StrikeZoneView"
import { drawUmpire } from "./umpireSprite"
import type { Point } from "./fieldPlay"
import { drawOutfield } from "./drawOutfield"
import { bags, fieldTimeline, type BaseName, type RunnerAdvance, type Fielder } from "./fieldTimeline"
export type { BaseName, RunnerAdvance } from "./fieldTimeline"
import { drawRunner, runProgress } from "./runnerSprite"
import { CALLS, sfx } from "./ballSound"

export type BallTraj = [number, number, number][]  // [x, y, z] engine feet

type Props = {
  venue?: string
  /** Who has each of the park's sponsor boards this season. */
  sponsors?: readonly (string | null)[]
  fence?: FencePost[]
  wallColor?: string
  /** A player's skin colour by name. */
  skinOf?: (name: string | null | undefined, batting?: boolean) => string | undefined
  reaction?: PitcherReaction
  speed?: number
  traj: BallTraj
  exitVelo: number
  launchAngle: number
  sprayAngle: number
  result?: string
  swing?: SwingInfo | null
  defenders?: Partial<Record<string, string>>
  /** Position of the fielder the record says handled the ball. */
  fielderCode?: string
  // A scored wild throw on the play
  throwError?: { by: string; to: "third" | "home"; extraBase: boolean }
  /** Who hit it, for his figure on the way to first. */
  batterName?: string
  bases?: { first: string | null; second: string | null; third: string | null }
  runnerAdvances?: RunnerAdvance[]
  fielderColor?: string
  fielderSecondaryColor?: string
  fielderAccentColor?: string
  runnerColor?: string
  runnerAccentColor?: string
  /** Cap colour, worn on the helmet and trousers, to match the team in the field. */
  runnerSecondaryColor?: string
}

type LabelMeta = { text: string; color: string; shadow: string }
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

function easeOutQuad(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return 1 - (1 - t) * (1 - t)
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

const OUT_COLOR = "#ef4444"
const SAFE_COLOR = "#22c55e"

// A home-run trot: nothing special, a fist pump, both arms up or pointing at the sky, chosen by batter and
// swing so a replay repeats it. The arms go up after the first strides and come down before the plate.
function cheerKind(name: string, exitVelo: number) {
  let hash = 11
  for (const ch of `${name}|${Math.round(exitVelo)}`) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return hash % 4
}
function dismayAmount(v: number) {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}
function cheerAmount(t: number) {
  const up = Math.max(0, Math.min(1, (t - 0.08) / 0.12))
  const down = Math.max(0, Math.min(1, (t - 0.9) / 0.08))
  return up * up * (3 - 2 * up) * (1 - down)
}

export default function FieldView({
  reaction,
  speed = 1,
  venue,
  sponsors,
  fence,
  wallColor,
  traj,
  exitVelo,
  launchAngle,
  sprayAngle,
  result,
  swing,
  defenders = {},
  fielderCode,
  throwError,
  batterName,
  bases,
  runnerAdvances = [],
  fielderColor = "#1d4ed8",
  fielderSecondaryColor = "#1e293b",
  fielderAccentColor = "#e0f2fe",
  runnerColor = "#dc2626",
  runnerAccentColor = "#ffffff",
  runnerSecondaryColor,
  skinOf,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animIdRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const raw: Point[] = traj.map(([x, y, z]) => ({ x, y, z }))
    if (raw.length < 2) return

    const wildThrow = throwError && { to: throwError.to, extraBase: throwError.extraBase,
      by: Object.keys(defenders ?? {}).find(code => defenders![code] === throwError.by) }
    const { plan, airMs, rollMs, flightMs, touchMs, grounder, caught, homer, fielders, primary,
      throwSegments, runners, totalAnimMs } = fieldTimeline(raw, result ?? "", launchAngle, exitVelo, runnerAdvances, fielderCode, venue, fence, wildThrow)
    // Wait for the final putout, including the relay on a double play.
    const finalOut = Math.max(flightMs, ...throwSegments.filter(seg => seg.out).map(seg => seg.callAt),
      ...runners.filter(r => r.advance.result === "out").map(r => r.callAt))
    const reactAt = homer ? airMs * 0.5 : reaction && reaction.kind >= 6 ? finalOut + 65 : flightMs + 75
    const points = plan.air
    const landPt = plan.land
    const strike = plan.wallHeightFt
    const segLens = [0]
    for (let i = 1; i < points.length; i++) segLens.push(segLens[i - 1] + distance(points[i], points[i - 1]))
    const totalLen = segLens[segLens.length - 1]
    const { first: firstBase, second: secondBase, third: thirdBase } = bags
    const SCORE_NUMBER: Record<string, string> = { P: "1", C: "2", "1B": "3", "2B": "4", "3B": "5", SS: "6", LF: "7", CF: "8", RF: "9" }
    const relayChain = throwSegments.length >= 2 && throwSegments[0].out
      ? [primary, ...throwSegments.map(s => s.receiver)].map(f => SCORE_NUMBER[f.code]) : []
    const start = performance.now()
    let lastRender = 0

    // Sounds on the play's own clock: gloves taking the ball, slides, the crowd
    const sounds: { ms: number; play: () => void }[] = []
    const at = (ms: number, play: () => void) => sounds.push({ ms, play })
    if (!homer) at(flightMs, () => sfx("glove", grounder ? 76 : 80))
    if (strike != null) at(airMs, () => sfx("wall"))
    const error = plan.error
    if (error) at(touchMs, () => sfx("glove", 58))
    const wildLeg = throwSegments.find(seg => seg.wild)
    for (const { receiver, wild } of throwSegments) {
      if (wild) at(wild.gatherAt, () => sfx("glove", 58))
      else at(receiver.catchAt!, () => sfx("glove", 92))
    }
    const banner = resultLabel(result ?? "", runnerAdvances.filter(a => a.result === "out").length)?.main.text
    if (banner && banner in CALLS) at(350, () => sfx("call", undefined, CALLS[banner as keyof typeof CALLS]))
    if (homer) at(airMs * 0.55, () => sfx("cheer", 1))
    for (const r of runners) {
      if (r.slide) at(r.finishAtMs - 180, () => sfx("slide"))
      if (!homer && r.advance.result === "scored") at(r.finishAtMs, () => sfx("cheer", 0.45))
    }
    sounds.sort((a, b) => a.ms - b.ms)
    let soundIndex = 0
    const park = parkFor(venue, fence)
    const jump = caught && distance(primary.start, primary.target) > 40
    const { x: catchX, y: catchY } = primary.target
    const angle = Math.atan2(catchX, catchY)
    const wallHeight = park?.fence?.findLast(post => post[0] <= angle * 180 / Math.PI)?.[2] ?? park?.height
    const wallCatch = caught && ["LF", "CF", "RF"].includes(primary.code) &&
      wallHeight != null && fenceDistance(angle, park) - Math.hypot(catchX, catchY) <= 20
    let layout: ReturnType<typeof outfieldLayout> | undefined
    const field = document.createElement("canvas")
    let animateCrowd: ReturnType<typeof drawOutfield>
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      field.width = canvas.width
      field.height = canvas.height
      animateCrowd = undefined
    }

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
    resizeObserver?.observe(canvas)
    resize()

    const render = (now: number) => {
      animIdRef.current = requestAnimationFrame(render)
      const elapsed = (now - start) * speed
      while (soundIndex < sounds.length && sounds[soundIndex].ms <= elapsed) sounds[soundIndex++].play()
      const minInterval = elapsed > totalAnimMs ? 1000 : 15
      if (now - lastRender < minInterval) return
      lastRender = now

      const w = canvas.clientWidth || 854
      const h = canvas.clientHeight || 480
      const scale = Math.max(0.01, Math.min(w / (w >= 720 ? 935 : 600), (h - 60) / (venue ? 490 : 440)))
      const cx = w / 2
      const homeY = h - 54
      const project = (p: Point) => ({ x: cx + p.x * scale, y: homeY - p.y * scale })

      ctx.clearRect(0, 0, w, h)
      if (!animateCrowd) {
        const layer = field.getContext("2d")
        if (!layer) return
        layer.setTransform(field.width / w, 0, 0, field.height / h, 0, 0)
        const bg = layer.createLinearGradient(0, 0, 0, h)
        bg.addColorStop(0, "#0f172a")
        bg.addColorStop(0.48, "#14532d")
        bg.addColorStop(1, "#0f3f2c")
        layer.fillStyle = bg
        layer.fillRect(0, 0, w, h)
        layout = park && outfieldLayout(park, scale, cx, homeY)
        animateCrowd = drawOutfield(layer, cx, homeY, scale, venue, wallColor, fence, sponsors)
      }
      ctx.drawImage(field, 0, 0, w, h)
      animateCrowd?.(ctx, elapsed, (homer && elapsed >= airMs * 0.55) ||
        runners.some(r => r.advance.result === "scored" && elapsed >= r.finishAtMs))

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
      const rolled = rolling ? easeOutQuad((elapsed - airMs) / rollMs) : 0
      const ballPos = rolling
        ? pointLerp(landPt, plan.pickup!, rolled)
        : pointLerp(points[seg], points[Math.min(seg + 1, points.length - 1)], segT)
      // Off the wall it drops to the grass and takes one more small hop
      if (rolling && strike != null) {
        ballPos.z = rolled < 0.6 ? strike * (1 - (rolled / 0.6) ** 2)
          : 3 * Math.sin(Math.min(1, (rolled - 0.6) / 0.4) * Math.PI)
      }
      // A misplay: the ball gets away at the first touch, and he goes after it a beat later
      const fumbled = !!error && elapsed >= touchMs
      const STUMBLE_MS = 300
      const recovery = !error ? 0 : easeInOutCubic(Math.min(1, Math.max(0,
        (elapsed - touchMs - STUMBLE_MS) / (flightMs - touchMs - STUMBLE_MS - 120))))
      // A ball about to be dropped comes down to the glove, not to the grass
      if (error?.kind === "drop" && !fumbled) ballPos.z = (ballPos.z ?? 0) + 7 * flightT ** 4
      if (error && fumbled) {
        const away = Math.min(1, (elapsed - touchMs) / (error.kind === "through" ? (flightMs - touchMs) * 0.75 : 480))
        Object.assign(ballPos, pointLerp(error.at, primary.target, easeOutQuad(away)))
        ballPos.z = error.kind === "drop" ? 7 * Math.max(0, 1 - (away / 0.7) ** 2)
          : error.kind === "bobble" ? 6 * Math.sin(Math.PI * away) : 0
      }
      const chase = Math.min(1, Math.max(0, (elapsed / (error ? touchMs : flightMs) - 0.08) / 0.9))
      const activeFielderT = chase * chase * (3 - 2 * chase)
      const sizeOf = (f: Fielder) => Math.max(0.52, scale * (f.active || f.catchAt != null ? 1.1 : 1.02))
      const facing = (f: Fielder) => {
        const travel = Math.sign(f.target.x - f.start.x) || 1
        if (error && f === primary) {
          if (!fumbled) return Math.sign(error.at.x - f.start.x) || 1
          if (elapsed < flightMs + 55) return Math.sign(f.target.x - error.at.x) || travel
        }
        if (elapsed < (f.catchAt ?? Infinity) - 200) return travel
        if (f.active && elapsed < flightMs + 55) return travel
        if (!f.active && f.throwAt && elapsed < f.catchAt! + 55) {
          const incoming = throwSegments.find(seg => seg.receiver === f)!
          return Math.sign(incoming.thrower.target.x - f.target.x) || 1
        }
        return f.face ?? travel
      }
      const progressOf = (f: Fielder) => f.active ? activeFielderT
        : f.catchAt == null ? activeFielderT * 0.68 : easeInOutCubic(elapsed / (f.catchAt - 150))
      const fielderNow = new Map<string, Point>()
      for (const f of fielders) {
        if (f === wildLeg?.wild?.backup) {
          // He comes part of the way over to back up, then goes after it once it is by
          const stage = pointLerp(f.start, f.target, 0.4)
          const passAt = wildLeg.receiver.catchAt!
          fielderNow.set(f.code, elapsed < passAt
            ? pointLerp(f.start, stage, easeInOutCubic(Math.max(0, elapsed) / passAt))
            : pointLerp(stage, f.target, easeInOutCubic(Math.min(1, (elapsed - passAt) / (wildLeg.wild.gatherAt - passAt - 60)))))
          continue
        }
        fielderNow.set(f.code, error && f === primary
          ? fumbled ? pointLerp(error.at, f.target, recovery) : pointLerp(f.start, error.at, activeFielderT)
          : pointLerp(f.start, f.target, progressOf(f)))
      }

      const onField = (point: Point, f = primary) => layout
        ? layout.place(project(point), jump && f === primary, wallCatch && f === primary ? wallHeight : undefined)
        : project(point)
      // A ball that hits the wall has to reach it, so it isn't held clear like the players
      const ballProject = homer || strike != null ? project : onField
      const primaryNow = fielderNow.get(primary.code) ?? primary.start
      const primaryScreen = onField(primaryNow)
      // (on an error, where the ball was going until it got away)
      const targetScreen = onField(error && !fumbled ? error.at : primary.target)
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

      const joints = new Map<Fielder, ReturnType<typeof drawFielder>>()
      for (const f of fielders) {
        const p = onField(fielderNow.get(f.code) ?? f.start, f)
        const t = progressOf(f)
        const moving = f.active || f.catchAt != null ? t : t / 0.68
        const missed = f === primary ? error : undefined
        const stride = missed && fumbled
          ? Math.sin(distance(missed.at, f.target) * recovery * 0.44) * Math.sin(recovery * Math.PI)
          : Math.sin(distance(f.start, f.target) * t * 0.44) * Math.sin(moving * Math.PI)
        // He makes a play on it at the first touch, then again when he finally picks it up
        // The man a wild throw gets by stays reaching for it
        const sinceCatch = missed && elapsed < touchMs + STUMBLE_MS ? elapsed - touchMs
          : f === wildLeg?.receiver ? Math.min(-60, elapsed - f.catchAt!)
          : elapsed - (f.catchAt ?? Infinity)
        joints.set(f, drawFielder(ctx, p.x, p.y, sizeOf(f), facing(f), stride,
          sinceCatch, elapsed - (f.throwAt ?? Infinity),
          f === primary ? (caught || error?.kind === "drop" ? "fly" : "ground") : "throw",
          fielderColor, fielderSecondaryColor, fielderAccentColor, {
            distance: distance(f.start, f.target), cover: !!f.base, tag: elapsed - (f.tagAt ?? Infinity),
            backhand: f.target.x < f.start.x - 13,
            watching: f.active && homer ? t : 0,
            dismay: f.code === "P" && reaction?.scene === "field" ? {
              kind: reaction.kind,
              amount: reaction.strength * dismayAmount((elapsed - reactAt) / 340)
                * (homer ? 1 : 1 - dismayAmount((elapsed - reactAt - 560) / 320)),
            } : undefined,
            skin: skinOf?.(defenders[f.code]),
            // Facing in toward the plate; his back shows while he goes out after one
            depth: 0.6 - 1.2 * Math.min(1, Math.max(0, (f.target.y - f.start.y) / 40)) * Math.max(0, Math.sin(Math.min(1, moving) * Math.PI)),
            quick: !f.active || grounder, bare: f.active && grounder && exitVelo < 58,
            phase: distance(f.start, f.target) * t * 0.44, run: Math.sin(moving * Math.PI),
          }))
      }

      // A held runner can be absent from the advance list.
      for (const base of ["first", "second", "third"] as const) {
        if (!bases?.[base] || runners.some(r => r.advance.from === base)) continue
        const p = project(bags[base])
        drawRunner(ctx, p.x, p.y, 1.18 * scale, { x: 1, y: 0 }, 0, "stand", runnerColor, runnerAccentColor, undefined, 0, { cap: runnerSecondaryColor, skin: skinOf?.(bases[base], true) })
      }
      // On a ball caught in the air the batter still runs it out, and pulls up when it is caught.
      // He is not part of the advances: nobody throws to first and no umpire calls him.
      if (caught && !runners.some(r => r.advance.from === "home") && elapsed >= 90) {
        const q = runProgress((Math.min(elapsed, flightMs + 220) - 90) / 3100)
        const p = project({ x: bags.first.x * q, y: bags.first.y * q })
        ctx.save()
        ctx.globalAlpha = 1 - easeInOutCubic((elapsed - flightMs - 750) / 450)
        drawRunner(ctx, p.x, p.y, 1.18 * scale, { x: 1, y: -1 }, Math.hypot(bags.first.x, bags.first.y) * q,
          q > 0 && elapsed < flightMs + 220 ? "run" : "stand", runnerColor, runnerAccentColor, undefined, 0,
          { cap: runnerSecondaryColor, skin: skinOf?.(batterName, true) })
        ctx.restore()
      }
      for (const r of runners) {
        const { advance, totalDist, slide } = r
        if (advance.from === "home" && elapsed < r.startAtMs) continue
        const after = elapsed - r.finishAtMs
        const out = advance.result === "out"
        const t = (elapsed - r.startAtMs) / r.durationMs
        const progress = runProgress(t)
        const at = (q: number) => project(pointAlongPath(r.path, r.lens, totalDist, q))
        const p = at(progress)
        const ahead = at(progress + 0.04)
        const behind = at(progress - 0.04)
        const heading = { x: ahead.x - behind.x, y: ahead.y - behind.y }
        // The batter runs through first, then walks back to the bag
        const back = r.through ? easeInOutCubic((after - 900) / 800) : 0
        const returning = back > 0 && back < 1
        const over = r.through ? 21 * easeOutQuad(after / 560) * (1 - back) : 0
        p.x += over * scale
        p.y -= over * scale
        const remaining = totalDist * (1 - progress)
        const moving = totalDist > 0 && t > 0 && (t < 1 || (r.through && (after < 485 || returning)))
        const called = elapsed >= r.callAt && advance.result !== "held"
        ctx.save()
        if (out || advance.to === "home") ctx.globalAlpha = 1 - easeInOutCubic((after - 330) / 390)
        drawRunner(ctx, p.x, p.y, 1.18 * scale, returning ? { x: -heading.x, y: -heading.y } : heading, totalDist * progress + over * Math.SQRT2,
          slide && remaining < 17 ? "slide" : moving ? "run" : "stand",
          runnerColor, runnerAccentColor, called ? (out ? OUT_COLOR : SAFE_COLOR) : undefined, after,
          { jog: homer, ready: caught && t < 0, slideT: 1 - remaining / 17, cap: runnerSecondaryColor, skin: skinOf?.(advance.runner, true),
            cheer: homer && advance.from === "home" ? { kind: cheerKind(advance.runner, exitVelo), amount: cheerAmount(t), phase: elapsed * 0.01 } : undefined })
        ctx.restore()
      }

      for (const f of fielders) {
        const p = onField(fielderNow.get(f.code) ?? f.start, f)
        ctx.font = `700 ${Math.max(9, 10 * scale)}px sans-serif`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const label = shortName(defenders[f.code] ?? f.code).slice(0, 10)
        const labelW = Math.min(70, Math.max(22, ctx.measureText(label).width + 10))
        const judging = f.base && elapsed > f.catchAt! - 400
        const above = p.y - (judging ? 58 : 32) * sizeOf(f) - 10
        const boundary = layout?.edge(p.x, labelW / 2) ?? -Infinity
        const below = above < 9 || above - 9 < boundary
        // Keep the name beside the player on the infield side, away from
        // the ball trail leading back toward the plate.
        const side = p.x < cx ? 1 : -1
        const labelX = below ? p.x + side * (17 * sizeOf(f) + labelW / 2 + 3) : p.x
        const labelY = below ? Math.max(p.y - 12 * sizeOf(f),
          (layout?.edge(labelX, labelW / 2) ?? -Infinity) + 10) : above
        ctx.fillStyle = "rgba(15,23,42,0.82)"
        ctx.beginPath()
        ctx.roundRect(labelX - labelW / 2, labelY - 8, labelW, 16, 7)
        ctx.fill()
        ctx.fillStyle = "#ffffff"
        ctx.fillText(label, labelX, labelY + 0.5, labelW - 6)
      }

      // The scorer's E over the man who misplayed it, or threw it away
      const culprit = error ? primary : wildLeg?.thrower
      const errorAt = error ? touchMs : wildLeg ? wildLeg.receiver.catchAt! : Infinity
      if (culprit && elapsed >= errorAt && elapsed < errorAt + 1900) {
        const p = onField(fielderNow.get(culprit.code) ?? culprit.start, culprit)
        const pop = Math.min(1, (elapsed - errorAt) / 140)
        const r = Math.max(9, 13 * scale) * pop
        const y = p.y - 44 * sizeOf(culprit) - r - 8
        ctx.beginPath()
        ctx.arc(p.x, y, r, 0, Math.PI * 2)
        ctx.fillStyle = "#dc2626"
        ctx.fill()
        ctx.strokeStyle = "#ffffff"
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = "#ffffff"
        ctx.font = `900 ${r * 1.3}px sans-serif`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText("E", p.x, y + 1)
      }

      const trailEnd = Math.max(1, Math.min(points.length - 1, seg + 1))
      ctx.beginPath()
      for (let i = 0; i <= trailEnd; i++) {
        const p = ballProject(points[i])
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      if (rolling) {
        const p = ballProject(ballPos)
        ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = "rgba(254,240,138,0.72)"
      ctx.lineWidth = 3
      ctx.stroke()

      if (primary.catchAt == null || elapsed < primary.catchAt) {
        const ballScreen = ballProject(ballPos)
        const ballHeight = ballPos.z ?? 0
        const shadowScale = Math.max(0.45, 1 - ballHeight / 170)
        ctx.beginPath()
        ctx.ellipse(ballScreen.x, ballScreen.y + 5 * scale, 6 * scale * shadowScale, 3 * scale * shadowScale, 0, 0, Math.PI * 2)
        ctx.fillStyle = "rgba(0,0,0,0.32)"
        ctx.fill()
        ctx.beginPath()
        const approach = primary.catchAt == null ? 0 : Math.max(0, 1 - (flightMs - elapsed) / 160)
        // Real height on screen: a 100 ft fly rises well clear of its shadow, a grounder stays on it.
        const height = Math.min(150 * scale, ballHeight * scale * 0.85)
        const bigger = 1 + Math.min(ballHeight, 150) / 330
        const glove = joints.get(primary)!.glove
        ctx.arc(lerp(ballScreen.x, glove.x, approach), Math.max(8, lerp(ballScreen.y - height, glove.y, approach)),
          5 * scale * bigger, 0, Math.PI * 2)
        ctx.fillStyle = "#fef08a"
        ctx.shadowColor = "rgba(250,204,21,0.85)"
        ctx.shadowBlur = 14
        ctx.fill()
        ctx.shadowBlur = 0
      }

      if (elapsed >= airMs) {
        const land = ballProject(landPt)
        const ft = Math.min(1, (elapsed - airMs) / 500)
        if (strike != null) {
          // The mark sits on the wall where it struck, with a short burst
          land.y -= strike * scale * 0.85
          ctx.beginPath()
          for (let i = 0; i < 8 && ft < 0.7; i++) {
            const a = i * Math.PI / 4
            ctx.moveTo(land.x + Math.cos(a) * (6 + ft * 14) * scale, land.y + Math.sin(a) * (6 + ft * 14) * scale)
            ctx.lineTo(land.x + Math.cos(a) * (13 + ft * 22) * scale, land.y + Math.sin(a) * (13 + ft * 22) * scale)
          }
          ctx.strokeStyle = `rgba(255,255,255,${1 - ft / 0.7})`
          ctx.lineWidth = 2
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(land.x, land.y, 10 * scale * (1 + ft * 0.9), 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(254,240,138,${0.8 * (1 - ft * 0.35)})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      if (elapsed >= flightMs) {
        const playElapsed = elapsed - flightMs
        // Throws that record an out — a routine single throw, a long
        // outfield assist relayed through a cutoff man, or the two legs of
        // a double play. Works the same whether the batted ball was a
        // grounder or a fly/liner caught for an out.
        for (const seg of throwSegments) {
          if (playElapsed < seg.startMs) continue
          const t = Math.min(1, (playElapsed - seg.startMs) / seg.durMs)
          const release = onField(seg.thrower.target, seg.thrower)
          const glove = onField(seg.receiver.target, seg.receiver)
          release.x += 13 * seg.thrower.face! * sizeOf(seg.thrower)
          release.y -= 29 * sizeOf(seg.thrower)
          glove.x += 9 * (Math.sign(seg.thrower.target.x - seg.receiver.target.x) || 1) * sizeOf(seg.receiver)
          glove.y -= 13 * sizeOf(seg.receiver)
          // A wild one sails by, over and to the side of the glove
          const loose = seg.wild ? project(seg.wild.to) : undefined
          if (loose) {
            glove.x += (Math.sign(loose.x - glove.x) || 1) * 15 * sizeOf(seg.receiver)
            glove.y -= 14 * sizeOf(seg.receiver)
          }
          ctx.beginPath()
          ctx.moveTo(release.x, release.y)
          ctx.lineTo(glove.x, glove.y)
          ctx.strokeStyle = t > 0 && t < 1 ? "rgba(255,255,255,0.8)" : "rgba(254,240,138,0.45)"
          ctx.lineWidth = t > 0 && t < 1 ? 2.5 : 2
          ctx.stroke()
          let throwScreen = pointLerp(release, loose ? glove : joints.get(seg.receiver)!.glove, t)
          if (seg.wild && loose && t >= 1) {
            const away = Math.min(1, (playElapsed - seg.startMs - seg.durMs) / 420)
            const rest = pointLerp(glove, loose, easeOutQuad(away))
            ctx.beginPath()
            ctx.moveTo(glove.x, glove.y)
            ctx.lineTo(rest.x, rest.y)
            ctx.stroke()
            if (elapsed >= seg.wild.gatherAt) continue
            const hop = 14 * scale * Math.abs(Math.sin(away * Math.PI * 2)) * (1 - away)
            throwScreen = { x: rest.x, y: rest.y - hop }
          } else if (t >= 1) continue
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
        if (base === "second") return { x: at.x - gap * 1.25, y: at.y - gap * 0.65 }
        return { x: at.x + gap * 1.4, y: at.y - gap * 0.42 }
      }
      const judge = (base: BaseName, call: "safe" | "out", time: number) => {
        const spot = umpireSpot(base, project(bags[base]))
        drawUmpire(ctx, spot.x, spot.y, umpireScale, call, elapsed - time, true)
      }
      for (const r of runners) {
        if (grounder && r.through && r.advance.result !== "out") judge("first", "safe", r.callAt + 90)
      }
      {
        const playElapsed = elapsed - flightMs
        let outNo = 0
        for (const seg of throwSegments) {
          if (!seg.endsLeg) continue
          judge(seg.base, seg.out ? "out" : "safe", seg.callAt)
          if (!seg.out) continue
          outNo += 1
          const since = elapsed - seg.callAt
          if (since < 0 || since > 1500) continue
          const at = project(bags[seg.base])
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
          const label = throwSegments.filter(s => s.endsLeg).length >= 2 ? `OUT ${outNo}` : "OUT"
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

    }

    animIdRef.current = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animIdRef.current)
      resizeObserver?.disconnect()
    }
  }, [reaction, speed, venue, sponsors, fence, wallColor, bases, defenders, exitVelo, fielderCode, throwError, launchAngle, result, traj, runnerAdvances, fielderColor, fielderSecondaryColor, fielderAccentColor, runnerColor, runnerAccentColor, runnerSecondaryColor, skinOf, batterName])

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

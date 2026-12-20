import { drawLeadOff } from "./runnerSprite"
import { drawCatcher } from "./catcherSprite"
import { drawUmpire, UMPIRE_CALL_MS, type UmpireCall } from "./umpireSprite"
import { CALLS, sfx } from "./ballSound"
import PlayResult from "./PlayResult"
import { useEffect, useRef, useState } from "react"
import { useResetOnChange } from "../../hooks/useResetOnChange"
import { drawPitcher, RELEASE_AT, throwingHand } from "./pitcherSprite"
import { pullsFoul, swingMotion } from "./swingMotion"
import { drawBatter, LOADED_AT } from "./batterSprite"

const PITCH_COLOR: Record<string, string> = {
  fastball: "#ff4444",
  cutter: "#ff8c00",
  sinker: "#f59e0b",
  curveball: "#3b82f6",
  slider: "#a855f7",
  changeup: "#22c55e",
  splitter: "#06b6d4",
}
function pitchColor(t: string): string { return PITCH_COLOR[t.toLowerCase()] ?? "#aaaaaa" }

function isStraightPitchType(pitchType: string) {
  return pitchType.toLowerCase() === "fastball"
}

export type PitchDot = {
  px: number; pz: number
  pitchType: string; outcome: string
  mx?: number; mz?: number
  velo?: number
}

const ZL = -0.83, ZR = 0.83, ENG_ZB = 1.5, ENG_ZT = 3.5

const PITCH_FULL: Record<string, string> = {
  fastball: "Fastball", cutter: "Cutter", sinker: "Sinker",
  curveball: "Curveball", slider: "Slider", changeup: "Changeup", splitter: "Splitter",
}

export type SwingInfo = {
  label: string
  detail: string
  tone: string
  color: string
  metric?: string
  /** Exit velocity of a ball in play, for the sound of contact. */
  ev?: number
  la?: number
  sa?: number
  breaksFromSecond?: boolean
}

export type Announcement = {
  label: string
  sub: string
  color: string
}

export type PickoffInfo = {
  base: "first" | "second" | "third"
  runner: string
  out: boolean
}

type AnimState = {
  active: boolean
  startTime: number
  // Start of the delivery to the ball leaving the hand, then its flight
  windup: number
  duration: number
  pendingDot: PitchDot | null
  // Where this pitch ends up, kept after the dot has landed
  target: PitchDot | null
  pendingSwing: SwingInfo | null
  pendingPlayResult: string
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n))
}

function easeOutCubic(x: number) {
  return 1 - Math.pow(1 - clamp01(x), 3)
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function readableTextColor(color: string) {
  const hex = color.replace("#", "")
  if (hex.length !== 6) return "#ffffff"
  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return (red * 299 + green * 587 + blue * 114) / 1000 > 155 ? "#111827" : "#ffffff"
}

function mapPitchToZone(dot: Pick<PitchDot, "px" | "pz">, zone: { x: number; y: number; w: number; h: number }) {
  const x = zone.x + ((dot.px - ZL) / (ZR - ZL)) * zone.w
  const y = zone.y + (1 - (dot.pz - ENG_ZB) / (ENG_ZT - ENG_ZB)) * zone.h
  return { x, y }
}

function mapPitchToCamera(dot: Pick<PitchDot, "px" | "pz">, zone: { x: number; y: number; w: number; h: number }, flip: boolean) {
  const p = mapPitchToZone(dot, zone)
  return flip ? { x: zone.x + zone.w - (p.x - zone.x), y: p.y } : p
}

// How far (in plate-plane feet) the pitch is off the straight line from the
// hand to where it crosses the plate, `t` of the way there.
function pitchBreak(dot: PitchDot, t: number) {
  // Gravity: every pitch arcs, the slow ones more
  const arc = t * (1 - t) * (0.35 + Math.max(0, 94 - (dot.velo ?? 90)) * 0.05)
  // Fastballs are the straight pitch
  if (isStraightPitchType(dot.pitchType)) return { px: 0, pz: arc }
  // mz follows the pfx_z convention: negative pitches dive, so they ride above
  // the line and drop onto it late; positive ones stay slightly under it.
  return {
    px: (t * t * t - t) * (dot.mx ?? 0) * 0.05,
    pz: arc + (t * t * t - t) * (dot.mz ?? 0) * 0.09,
  }
}

// Distances from the camera at release and at the plate, in feet. Flattened a
// little from true perspective so the ball can still be followed early on.
const RELEASE_DEPTH = 60, PLATE_DEPTH = 24

/** How far across the screen, and how large, the ball is `s` of the way in. */
function flightView(s: number) {
  const depth = lerp(RELEASE_DEPTH, PLATE_DEPTH, clamp01(s))
  const across = (1 / depth - 1 / RELEASE_DEPTH) / (1 / PLATE_DEPTH - 1 / RELEASE_DEPTH)
  return { across, near: PLATE_DEPTH / depth }
}

function pitchOutcomeLabel(dot: PitchDot, playResult: string) {
  const oc = dot.outcome.toLowerCase()
  const pr = playResult.toLowerCase()
  if (pr.includes("strikes out") || pr.includes("strikeout") || pr.includes("strike out")) return "STRIKEOUT"
  if (pr.includes("walk")) return "FOUR BALL"
  if (oc === "ball") return "BALL"
  if (oc === "foul") return "FOUL"
  if (oc === "in play") return null
  return "STRIKE"
}

function drawSecondBasePlate(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const size = 7.5 * scale
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, 0.36)
  ctx.fillStyle = "#f8fafc"
  ctx.strokeStyle = "rgba(15,23,42,0.24)"
  ctx.lineWidth = Math.max(0.8, 0.85 * scale)
  ctx.beginPath()
  ctx.moveTo(0, -size)
  ctx.lineTo(size, 0)
  ctx.lineTo(0, size)
  ctx.lineTo(-size, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function batterDisplayName(name: string, fallback: "L" | "R") {
  const trimmed = name.trim()
  if (!trimmed) return fallback
  return trimmed.split(/\s+/).at(-1) ?? trimmed
}

// Name tag under the batter's feet
function drawBatterName(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  scale: number,
  teamColor: string,
) {
  ctx.save()
  ctx.font = `800 ${Math.round(9 * scale)}px "Barlow Condensed", sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const width = ctx.measureText(label.toUpperCase()).width + 10 * scale
  ctx.fillStyle = teamColor
  ctx.beginPath()
  ctx.roundRect(x - width / 2, y - 6.5 * scale, width, 13 * scale, 3 * scale)
  ctx.fill()
  ctx.fillStyle = readableTextColor(teamColor)
  ctx.fillText(label.toUpperCase(), x, y + 0.5 * scale)
  ctx.restore()
}

function drawPitchLabel(ctx: CanvasRenderingContext2D, dot: PitchDot, x: number, y: number) {
  if (!dot.velo) return
  const name = PITCH_FULL[dot.pitchType.toLowerCase()] ?? dot.pitchType
  const mph = Math.round(dot.velo)
  const kmh = Math.round(dot.velo * 1.60934)
  ctx.save()
  ctx.font = "700 11px sans-serif"
  const speed = `${mph} mph · ${kmh} km/h`
  const w = Math.max(104, ctx.measureText(speed).width + 22, ctx.measureText(name).width + 22)
  ctx.fillStyle = "rgba(0,0,0,0.72)"
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - 34, w, 28, 7)
  ctx.fill()
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "#ffffff"
  ctx.fillText(speed, x, y - 24)
  ctx.fillStyle = pitchColor(dot.pitchType)
  ctx.fillText(name, x, y - 12)
  ctx.restore()
}

export default function StrikeZoneView({
  history,
  incoming,
  batHand = "R",
  batterName = "",
  pitchHand = "R",
  pitcherStyle,
  batterStyle,
  playResult,
  swing,
  pitcherColor,
  pitcherSecondaryColor = "#1e293b",
  pitcherAccentColor = "#ffffff",
  batterColor = "#1e293b",
  batterAccentColor = "#ffffff",
  runnerOnSecond,
  hasRunners = runnerOnSecond,
  runnerColor = "#dc2626",
  pickoff,
  umpireSignal,
  hideOverlay,
  speed = 1,
}: {
  history: PitchDot[]
  incoming?: PitchDot
  batHand?: "L" | "R"
  batterName?: string
  pitchHand?: "L" | "R"
  /** How this pitcher and batter look (from the simulator); without it the common motion is drawn */
  pitcherStyle?: number[]
  batterStyle?: number[]
  playResult?: string
  swing?: SwingInfo | null
  pitcherColor?: string
  pitcherSecondaryColor?: string
  pitcherAccentColor?: string
  batterColor?: string
  batterAccentColor?: string
  runnerOnSecond?: boolean
  hasRunners?: boolean
  runnerColor?: string
  pickoff?: PickoffInfo | null
  /** A call the plate umpire signals for a steal or pickoff; `id` changes for each new one. */
  umpireSignal?: { call: "safe" | "out"; id: number } | null
  // Lets the parent hide the STRIKE/BALL/FOUL overlay when it's showing its
  // own announcement (steal, pickoff, substitution) at the same position —
  // those don't arrive via a new `incoming` pitch, so this component has no
  // other way to know it should step aside.
  hideOverlay?: boolean
  /** Replay speed; the delivery and the flight shorten with it. */
  speed?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>(0)
  const animRef = useRef<AnimState>({
    active: false,
    startTime: 0,
    windup: 560,
    duration: 400,
    pendingDot: null,
    target: null,
    pendingSwing: null,
    pendingPlayResult: "",
  })
  const swingRef = useRef<SwingInfo | null>(null)
  const speedRef = useRef(speed)
  const historyRef = useRef(history)
  const runnerOnSecondRef = useRef(runnerOnSecond)
  const runnerColorRef = useRef(runnerColor)
  const pickoffRef = useRef<{ event: PickoffInfo; startTime: number } | null>(null)
  const signalRef = useRef<{ call: "safe" | "out"; id: number } | null>(null)
  const [outcomeLabel, setOutcomeLabel] = useState<string | null>(null)
  const [swingDisplay, setSwingDisplay] = useState<SwingInfo | null>(null)

  useEffect(() => { swingRef.current = swing ?? null }, [swing])
  useEffect(() => { speedRef.current = speed }, [speed])
  useEffect(() => { historyRef.current = history }, [history])
  useEffect(() => { animRef.current.pendingSwing = swing ?? null }, [swing])
  useEffect(() => { runnerOnSecondRef.current = runnerOnSecond }, [runnerOnSecond])
  useEffect(() => { runnerColorRef.current = runnerColor }, [runnerColor])
  // Drop the cached outcome/swing text while hidden — otherwise it just
  // waits offscreen and pops back up once the parent's announcement clears.
  useResetOnChange([hideOverlay], () => {
    if (!hideOverlay) return
    setOutcomeLabel(null)
    setSwingDisplay(null)
  })
  useEffect(() => { signalRef.current = umpireSignal ?? null }, [umpireSignal])
  useEffect(() => {
    if (!pickoff) return
    pickoffRef.current = { event: pickoff, startTime: performance.now() }
  }, [pickoff])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    let lastRender = 0
    const resize = () => {
      lastRender = 0 // resizing clears the canvas, so draw on the next frame
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
    resizeObserver?.observe(canvas)
    resize()

    let impactStart = -1000
    let impactDot: PitchDot | null = null
    // A fouled ball leaves the bat toward the stands; the umpire signals the call
    let foulStart = -1000
    let foulFrom = { x: 0, y: 0 }
    let foulDir = 1
    let callStart = -1000
    let callKind: UmpireCall = "strike"
    let lastSignalId = -1

    const render = (now: number) => {
      rafRef.current = requestAnimationFrame(render)
      const anim = animRef.current
      const pickoffAnim = pickoffRef.current
      const isAnimating =
        anim.active ||
        now - anim.startTime < anim.windup + anim.duration + anim.windup * 2 ||
        now - impactStart < 420 ||
        now - foulStart < 1000 ||
        now - callStart < UMPIRE_CALL_MS ||
        (signalRef.current !== null && signalRef.current.id !== lastSignalId) ||
        Boolean(pickoffAnim && now - pickoffAnim.startTime < 1300)
      const minInterval = isAnimating ? 15 : 1000
      if (now - lastRender < minInterval) return
      lastRender = now

      const w = canvas.clientWidth || 854
      const h = canvas.clientHeight || 480
      // A steal or pickoff call: the umpire signals it once, a beat after the throw
      const signal = signalRef.current
      if (signal && signal.id !== lastSignalId) {
        lastSignalId = signal.id
        callStart = now + 420
        callKind = signal.call
      }

      // Low catcher camera: the strike zone stays centered on the plate.
      // Only the batter-side UI flips; the mound and pitcher stay on the
      // center line so they align with the extended foul lines.
      const flip = batHand === "R"
      const plateY = h - Math.max(66, h * 0.1)
      // Sprites keep the scale of the full-size frame; only the drawn zone is smaller.
      const frameW = Math.min(w * 0.56, h * 0.5)
      const zoneW = frameW * 0.52
      const zoneH = zoneW * 1.08
      const frameY = Math.max(64, h * 0.27)
      const zone = {
        x: w / 2 - zoneW / 2,
        y: frameY + (frameW * 1.08 - zoneH) / 2 + h * 0.13,
        w: zoneW,
        h: zoneH,
      }
      const plateX = zone.x + zone.w / 2
      const mound = {
        x: plateX,
        y: frameY - frameW * 1.08 * 0.04,
      }
      const boxScale = frameW / 158
      const secondBasePoint = { x: mound.x, y: mound.y - 48 * boxScale }
      const pickoffTargets = {
        first: { x: plateX + frameW * 0.62, y: frameY + frameW * 1.08 * 0.54 },
        second: secondBasePoint,
        third: { x: plateX - frameW * 0.62, y: frameY + frameW * 1.08 * 0.54 },
      }

      ctx.clearRect(0, 0, w, h)
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, "#050a14")
      bg.addColorStop(0.5, "#163f2a")
      bg.addColorStop(1, "#7a4620")
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      // Distant stadium glow at the release point sells the depth.
      const glow = ctx.createRadialGradient(mound.x, mound.y - 10, 0, mound.x, mound.y - 10, w * 0.32)
      glow.addColorStop(0, "rgba(255,255,255,0.14)")
      glow.addColorStop(1, "rgba(255,255,255,0)")
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)

      // The dirt circle around home plate.
      ctx.fillStyle = "rgba(120,53,15,0.78)"
      ctx.beginPath()
      ctx.ellipse(plateX, plateY + 6 * boxScale, 190 * boxScale, 82 * boxScale, 0, 0, Math.PI * 2)
      ctx.fill()
      // The edge of the circle is chalked
      ctx.strokeStyle = "rgba(255,255,255,0.5)"
      ctx.lineWidth = Math.max(1.5, 1.4 * boxScale)
      ctx.beginPath()
      ctx.ellipse(plateX, plateY + 6 * boxScale, 190 * boxScale, 82 * boxScale, 0, Math.PI * 1.03, Math.PI * 1.97)
      ctx.stroke()

      ctx.fillStyle = "rgba(92,51,23,0.95)"
      ctx.beginPath()
      ctx.ellipse(mound.x, mound.y + 34 * boxScale, 44 * boxScale, 11 * boxScale, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#eeeeee"
      ctx.fillRect(mound.x - 8 * boxScale, mound.y + 30 * boxScale, 16 * boxScale, 2.2 * boxScale)

      const elapsed = now - anim.startTime
      // The ball is in the air once the windup is over
      const flightT = anim.active ? clamp01((elapsed - anim.windup) / anim.duration) : 0
      // The body keeps following through after the release, holds, then resets
      const delivery = anim.windup / RELEASE_AT
      const pace = 600 / anim.windup
      const delivering = anim.startTime > 0 && elapsed < delivery + 550 / pace
      const deliveryT = delivering ? clamp01(elapsed / delivery) : 0
      const recover = delivering ? clamp01(((elapsed - delivery) * pace - 250) / 300) : 0

      drawSecondBasePlate(ctx, secondBasePoint.x, secondBasePoint.y, boxScale)

      if (runnerOnSecondRef.current) {
        // Use the pitch clock, including the portion after the ball arrives.
        const live = anim.startTime > 0 && anim.target
        drawLeadOff(ctx, secondBasePoint.x, secondBasePoint.y, boxScale,
          runnerColorRef.current ?? "#dc2626",
          live ? elapsed / anim.windup : 0,
          live ? (elapsed - anim.windup - anim.duration) / anim.windup : -1,
          !!anim.pendingSwing?.breaksFromSecond)
      }

      const pitcherSpot = { x: mound.x, y: mound.y + 23 * boxScale, scale: 0.34 * boxScale }
      const motion = { pitchType: anim.target?.pitchType ?? "", velo: anim.target?.velo, stretch: !!hasRunners, style: pitcherStyle }
      const releasePoint = throwingHand(pitcherSpot.x, pitcherSpot.y, pitcherSpot.scale, pitchHand, RELEASE_AT, motion)
      drawPitcher(
        ctx,
        pitcherSpot.x,
        pitcherSpot.y,
        pitcherSpot.scale,
        pitchHand,
        deliveryT,
        recover,
        pitcherColor,
        pitcherSecondaryColor,
        pitcherAccentColor,
        motion,
      )

      ctx.fillStyle = "rgba(0,0,0,0.18)"
      ctx.beginPath()
      ctx.roundRect(zone.x - 14, zone.y - 14, zone.w + 28, zone.h + 28, 14)
      ctx.fill()
      const zoneFill = ctx.createLinearGradient(0, zone.y, 0, zone.y + zone.h)
      zoneFill.addColorStop(0, "rgba(255,255,255,0.08)")
      zoneFill.addColorStop(1, "rgba(217,119,6,0.18)")
      ctx.fillStyle = zoneFill
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h)
      ctx.strokeStyle = "rgba(255,255,255,0.72)"
      ctx.lineWidth = 2
      ctx.strokeRect(zone.x, zone.y, zone.w, zone.h)
      ctx.strokeStyle = "rgba(255,255,255,0.22)"
      ctx.lineWidth = 1
      for (let i = 1; i < 3; i++) {
        const x = zone.x + zone.w / 3 * i
        const y = zone.y + zone.h / 3 * i
        ctx.beginPath()
        ctx.moveTo(x, zone.y)
        ctx.lineTo(x, zone.y + zone.h)
        ctx.moveTo(zone.x, y)
        ctx.lineTo(zone.x + zone.w, y)
        ctx.stroke()
      }

      ctx.strokeStyle = "rgba(255,255,255,0.34)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(plateX, plateY)
      ctx.lineTo(-w * 0.08, frameY + frameW * 1.08 * 0.36)
      ctx.moveTo(plateX, plateY)
      ctx.lineTo(w * 1.08, frameY + frameW * 1.08 * 0.36)
      ctx.stroke()

      if (pickoffRef.current) {
        const elapsed = now - pickoffRef.current.startTime
        if (elapsed < 1300) {
          const pickoffT = clamp01(elapsed / 760)
          const target = pickoffTargets[pickoffRef.current.event.base]
          const start = {
            x: mound.x + (pitchHand === "L" ? -12 : 12) * boxScale,
            y: mound.y + 10 * boxScale,
          }
          const ball = {
            x: lerp(start.x, target.x, easeOutCubic(pickoffT)),
            y: lerp(start.y, target.y, easeOutCubic(pickoffT)),
          }
          const fade = elapsed < 980 ? 1 : 1 - clamp01((elapsed - 980) / 320)
          ctx.save()
          ctx.globalAlpha = fade
          ctx.strokeStyle = pickoffRef.current.event.out ? "rgba(249,115,22,0.9)" : "rgba(148,163,184,0.85)"
          ctx.lineWidth = 2.5
          ctx.setLineDash([7, 8])
          ctx.beginPath()
          ctx.moveTo(start.x, start.y)
          ctx.lineTo(target.x, target.y)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.shadowColor = pickoffRef.current.event.out ? "#f97316" : "#e2e8f0"
          ctx.shadowBlur = 14
          ctx.fillStyle = "#ffffff"
          ctx.beginPath()
          ctx.arc(ball.x, ball.y, 6.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
          if (elapsed > 620) {
            const ringT = clamp01((elapsed - 620) / 420)
            ctx.strokeStyle = pickoffRef.current.event.out ? `rgba(249,115,22,${1 - ringT})` : `rgba(226,232,240,${1 - ringT})`
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.arc(target.x, target.y, 10 + ringT * 28, 0, Math.PI * 2)
            ctx.stroke()
          }
          ctx.restore()
        } else {
          pickoffRef.current = null
        }
      }

      // Ground shadow first, so the plate reads as sitting in the dirt
      // rather than floating on top of it.
      ctx.fillStyle = "rgba(0,0,0,0.3)"
      ctx.beginPath()
      ctx.ellipse(plateX, plateY + 20 * boxScale, 34 * boxScale, 12 * boxScale, 0, 0, Math.PI * 2)
      ctx.fill()

      const platePath = new Path2D()
      platePath.moveTo(plateX, plateY)
      platePath.lineTo(plateX + 30 * boxScale, plateY + 13 * boxScale)
      platePath.lineTo(plateX + 20 * boxScale, plateY + 35 * boxScale)
      platePath.lineTo(plateX - 20 * boxScale, plateY + 35 * boxScale)
      platePath.lineTo(plateX - 30 * boxScale, plateY + 13 * boxScale)
      platePath.closePath()

      const plateFill = ctx.createLinearGradient(0, plateY, 0, plateY + 35 * boxScale)
      plateFill.addColorStop(0, "#ffffff")
      plateFill.addColorStop(1, "#dbe2ea")
      ctx.fillStyle = plateFill
      ctx.fill(platePath)
      ctx.strokeStyle = "rgba(15,23,42,0.35)"
      ctx.lineWidth = 1.5
      ctx.stroke(platePath)

      ctx.strokeStyle = "rgba(255,255,255,0.22)"
      ctx.lineWidth = 2
      ctx.strokeRect(plateX - 105 * boxScale, plateY - 44 * boxScale, 70 * boxScale, 112 * boxScale)
      ctx.strokeRect(plateX + 35 * boxScale, plateY - 44 * boxScale, 70 * boxScale, 112 * boxScale)

      // The batter strides as the pitcher winds up. A swing is timed so the
      // bat is through the zone as the ball arrives; then they reset.
      const sinceArrival = elapsed - anim.windup - anim.duration
      const load = anim.startTime > 0 ? LOADED_AT * clamp01(elapsed / anim.windup) : 0
      const batting = swingMotion(anim.target, anim.target ? anim.pendingSwing : null, load, sinceArrival * pace)
      const batterX = flip ? plateX - 96 * boxScale : plateX + 96 * boxScale
      const batterFeet = Math.min(plateY + 14 * boxScale, h - 16 * boxScale)
      // The sprite offsets the barrel above or below the target for a miss.
      const crossing = anim.startTime > 0 && anim.target
        ? mapPitchToCamera(anim.target, zone, flip)
        : undefined
      drawBatter(
        ctx,
        batterX,
        batterFeet,
        1.25 * boxScale,
        batHand,
        batting.t,
        batterColor,
        batterAccentColor,
        crossing,
        batting,
        batterStyle,
      )
      drawBatterName(ctx, batterX, batterFeet + 9 * boxScale, batterDisplayName(batterName, batHand), boxScale, batterColor)

      const thrown = anim.startTime > 0 && anim.target && sinceArrival < 1200
      drawCatcher(ctx, plateX, plateY, h, 1.25 * boxScale * 0.95, pitcherColor ?? "#475569", pitcherSecondaryColor, pitcherAccentColor, {
        target: thrown ? crossing : undefined,
        flight: flightT > 0 || sinceArrival >= 0 ? clamp01((elapsed - anim.windup) / anim.duration) : 0,
        sinceArrival: thrown ? sinceArrival : -1,
        catches: !anim.pendingSwing || anim.pendingSwing.detail === "MISS",
      })

      for (const dot of historyRef.current) {
        const p = mapPitchToCamera(dot, zone, flip)
        ctx.beginPath()
        ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2)
        ctx.fillStyle = pitchColor(dot.pitchType)
        ctx.globalAlpha = 0.85
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.strokeStyle = "rgba(255,255,255,0.72)"
        ctx.lineWidth = 1.5
        ctx.stroke()
        if (dot.velo) drawPitchLabel(ctx, dot, p.x, p.y)
      }

      if (anim.active) {
        const pitchTint = anim.pendingDot ? pitchColor(anim.pendingDot.pitchType) : "#ffffff"

        // Release flash — a sharp pop right as the ball leaves the hand,
        // instead of a slow glow smeared across the whole flight.
        if (flightT > 0 && flightT < 0.3) {
          ctx.save()
          const flashGrad = ctx.createRadialGradient(releasePoint.x, releasePoint.y, 0, releasePoint.x, releasePoint.y, 14)
          flashGrad.addColorStop(0, `${pitchTint}dd`)
          flashGrad.addColorStop(1, `${pitchTint}00`)
          ctx.globalAlpha = 1 - flightT / 0.3
          ctx.fillStyle = flashGrad
          ctx.beginPath()
          ctx.arc(releasePoint.x, releasePoint.y, 14, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }

        if (flightT > 0) {
          const straightFastball = anim.pendingDot ? isStraightPitchType(anim.pendingDot.pitchType) : false
          const speedFactor = anim.pendingDot?.velo
            ? Math.min(1.6, Math.max(0.7, anim.pendingDot.velo / 92))
            : 1
          const nSamples = 14
          const trail: { x: number; y: number; r: number; depth: number }[] = []
          const targetPoint = anim.pendingDot
            ? mapPitchToCamera(anim.pendingDot, zone, flip)
            : { x: plateX, y: zone.y + zone.h * 0.5 }
          for (let i = 0; i < nSamples; i++) {
            const back = (nSamples - 1 - i) * 0.018 * speedFactor
            const st = Math.max(0, flightT - back)
            const view = flightView(st)
            const depth = 1 - view.across
            const position = {
              x: lerp(releasePoint.x, targetPoint.x, view.across),
              y: lerp(releasePoint.y, targetPoint.y, view.across),
            }
            if (anim.pendingDot) {
              const bend = pitchBreak(anim.pendingDot, st)
              const bent = mapPitchToCamera({ px: anim.pendingDot.px + bend.px, pz: anim.pendingDot.pz + bend.pz }, zone, flip)
              position.x += (bent.x - targetPoint.x) * view.near
              position.y += (bent.y - targetPoint.y) * view.near
            }
            const size = (straightFastball ? 9 : 9.5) * view.near * Math.max(0.75, Math.min(1.25, boxScale / 2.2))
            trail.push({
              ...position,
              r: size,
              depth,
            })
            }

          // Tapered, pitch-colored motion-blur streak.
          for (let i = 0; i < trail.length - 1; i++) {
            const a = trail[i]
            const b = trail[i + 1]
            ctx.globalAlpha = (i / trail.length) * 0.55
            ctx.strokeStyle = pitchTint
            ctx.lineWidth = lerp(1, a.r * 1.4, i / trail.length)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
          ctx.globalAlpha = 1

          const current = trail[trail.length - 1]

          // Seam-spin flicker on the ball itself.
          ctx.save()
          ctx.translate(current.x, current.y)
          ctx.rotate((now * 0.03) % (Math.PI * 2))
          ctx.strokeStyle = "rgba(255,255,255,0.85)"
          ctx.lineWidth = Math.max(1, current.r * 0.22)
          ctx.beginPath()
          ctx.arc(0, 0, current.r * 0.62, 0.3, 2.2)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(0, 0, current.r * 0.62, Math.PI + 0.3, Math.PI + 2.2)
          ctx.stroke()
          ctx.restore()

          // Core ball, glowing brighter as it closes in.
          ctx.beginPath()
          ctx.arc(current.x, current.y, current.r, 0, Math.PI * 2)
          ctx.fillStyle = pitchTint
          ctx.shadowColor = pitchTint
          ctx.shadowBlur = lerp(6, 22, easeOutCubic(1 - current.depth))
          ctx.fill()
          ctx.shadowBlur = 0
          ctx.beginPath()
          ctx.arc(current.x - current.r * 0.3, current.y - current.r * 0.3, current.r * 0.35, 0, Math.PI * 2)
          ctx.fillStyle = "rgba(255,255,255,0.85)"
          ctx.fill()
        }

        if (flightT >= 1) {
          anim.active = false
          if (anim.pendingDot) {
            impactStart = now
            impactDot = anim.pendingDot
            historyRef.current = [...historyRef.current, anim.pendingDot]
            const label = pitchOutcomeLabel(anim.pendingDot, anim.pendingPlayResult)
            setOutcomeLabel(label)
            if (label && label in CALLS) sfx("call", undefined, CALLS[label as keyof typeof CALLS])
            if (label === "STRIKE" || label === "STRIKEOUT" || label === "FOUL") {
              callStart = now
              callKind = label === "FOUL" ? "foul" : "strike"
            }
            if (label === "FOUL") {
              // Early swings pull the ball foul, late ones push it the other way; the
              // location of the pitch decides which, so a replay always looks the same.
              const pull = batterX >= plateX ? 1 : -1
              const early = pullsFoul(anim.pendingDot.px, anim.pendingDot.pz)
              foulStart = now
              foulFrom = mapPitchToCamera(anim.pendingDot, zone, flip)
              foulDir = early ? pull : -pull
            }
            setSwingDisplay(anim.pendingSwing)
            // Sound and the video script listen for the catch and for contact
            if (!anim.pendingSwing || anim.pendingSwing.detail === "MISS") {
              window.dispatchEvent(new CustomEvent("jbl-catch", { detail: { velo: anim.pendingDot.velo } }))
              if (anim.pendingSwing) sfx("swing")
            } else {
              window.dispatchEvent(new CustomEvent("jbl-hit", {
                detail: { ev: anim.pendingSwing.ev, foul: anim.pendingSwing.detail === "FOUL" },
              }))
            }
            anim.pendingDot = null
          }
        }
      }

      if (impactDot && now - impactStart < 460) {
        const it = clamp01((now - impactStart) / 460)
        const p = mapPitchToCamera(impactDot, zone, flip)
        const tint = pitchColor(impactDot.pitchType)

        // Quick bright flash burst on catch.
        if (it < 0.3) {
          const flashT = it / 0.3
          ctx.save()
          const burstGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 40)
          burstGrad.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - flashT)})`)
          burstGrad.addColorStop(1, "rgba(255,255,255,0)")
          ctx.fillStyle = burstGrad
          ctx.beginPath()
          ctx.arc(p.x, p.y, 40, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }

        // Expanding ring, tinted by pitch type.
        const ringAlpha = Math.round(0.65 * (1 - it) * 255).toString(16).padStart(2, "0")
        ctx.beginPath()
        ctx.arc(p.x, p.y, 9 + it * 34, 0, Math.PI * 2)
        ctx.strokeStyle = `${tint}${ringAlpha}`
        ctx.lineWidth = 3
        ctx.stroke()

        // Sparks radiating outward from the mitt.
        const sparkCount = 6
        for (let i = 0; i < sparkCount; i++) {
          const angle = (i / sparkCount) * Math.PI * 2 + 0.4
          const dist = 10 + it * 30
          const sx = p.x + Math.cos(angle) * dist
          const sy = p.y + Math.sin(angle) * dist
          ctx.beginPath()
          ctx.arc(sx, sy, Math.max(0, 2.2 * (1 - it)), 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - it)})`
          ctx.fill()
        }
      }

      // The foul ball flies off the bat, up and out toward the seats, growing as it nears the camera
      if (now - foulStart < 950) {
        const ft = clamp01((now - foulStart) / 950)
        const rise = easeOutCubic(ft)
        const px = foulFrom.x + foulDir * w * 0.46 * rise
        const py = foulFrom.y - h * 0.5 * rise + h * 0.14 * ft * ft
        const radius = (5 + 16 * ft) * Math.max(0.75, Math.min(1.25, boxScale / 2.2))
        const fade = ft < 0.7 ? 1 : 1 - (ft - 0.7) / 0.3
        ctx.save()
        ctx.globalAlpha = fade
        for (let i = 1; i <= 8; i++) {
          const bt = Math.max(0, ft - i * 0.018)
          const bRise = easeOutCubic(bt)
          ctx.globalAlpha = fade * (1 - i / 9) * 0.5
          ctx.fillStyle = "#f8fafc"
          ctx.beginPath()
          ctx.arc(foulFrom.x + foulDir * w * 0.46 * bRise, foulFrom.y - h * 0.5 * bRise + h * 0.14 * bt * bt, radius * (1 - i / 12), 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = fade
        ctx.shadowColor = "#fde68a"
        ctx.shadowBlur = 16
        ctx.fillStyle = "#ffffff"
        ctx.beginPath()
        ctx.arc(px, py, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.strokeStyle = "#ef4444"
        ctx.lineWidth = Math.max(1, radius * 0.16)
        ctx.beginPath()
        ctx.arc(px, py, radius * 0.62, 0.4, 2.3)
        ctx.stroke()
        ctx.restore()
      }

      // The plate umpire, at the edge of the frame opposite the batter
      if (now - callStart < UMPIRE_CALL_MS) {
        const umpX = flip ? plateX + frameW * 0.4 : plateX - frameW * 0.4
        drawUmpire(ctx, umpX, h + 6 * boxScale, 1.25 * boxScale * 0.95 * 0.55, callKind, now - callStart)
      }
    }

    rafRef.current = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafRef.current)
      resizeObserver?.disconnect()
    }
  }, [batHand, batterName, pitchHand, pitcherStyle, batterStyle, hasRunners, pitcherColor, pitcherSecondaryColor, pitcherAccentColor, batterColor, batterAccentColor])

  useEffect(() => {
    if (!incoming) return
    const clearFrame = requestAnimationFrame(() => {
      setOutcomeLabel(null)
      setSwingDisplay(null)
    })

    const velo = incoming.velo ?? 90
    const veloFps = velo * 1.4667
    const flightSec = 60.5 / veloFps
    const straightFastball = isStraightPitchType(incoming.pitchType)
    const isPowerPitch = straightFastball || ["sinker", "cutter"].includes(incoming.pitchType.toLowerCase())
    const mult = straightFastball ? 0.78 : isPowerPitch ? 1.08 : 1.42
    const minDuration = straightFastball ? 430 : 760
    // Only the last part of this used to be flight, before the windup existed
    const flightMs = Math.max(minDuration, Math.round(flightSec * 1000 * mult)) * 0.65
    const pace = Math.max(1, speedRef.current)

    animRef.current = {
      active: true,
      startTime: performance.now(),
      windup: 600 / pace,
      duration: flightMs / pace,
      pendingDot: incoming,
      target: incoming,
      pendingSwing: swingRef.current,
      pendingPlayResult: playResult ?? "",
    }
    return () => cancelAnimationFrame(clearFrame)
  }, [incoming, pitchHand, playResult])

  const outcomeMeta: Record<string, { color: string; shadow: string }> = {
    STRIKE: { color: "#f87171", shadow: "#7f1d1d" },
    BALL: { color: "#60a5fa", shadow: "#1e3a8a" },
    FOUL: { color: "#facc15", shadow: "#78350f" },
    STRIKEOUT: { color: "#f87171", shadow: "#7f1d1d" },
    "FOUR BALL": { color: "#60a5fa", shadow: "#1e3a8a" },
  }
  const om = outcomeLabel ? outcomeMeta[outcomeLabel] : null
  const swingOnlyLabel = !outcomeLabel && swingDisplay ? swingDisplay.label : null
  const showPitchOverlay = !hideOverlay && ((outcomeLabel && om) || swingOnlyLabel)

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="block h-full w-full bg-slate-950" />

      {showPitchOverlay && (
        <PlayResult
          label={outcomeLabel ?? swingOnlyLabel ?? ""}
          color={om?.color ?? swingDisplay?.color ?? "#10b981"}
          shadow={om?.shadow}
          swing={outcomeLabel === "STRIKEOUT" || outcomeLabel === "FOUL" ? null : swingDisplay}
        />
      )}
    </div>
  )
}

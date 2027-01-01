import type { PitchShape } from "./pitcherProfile"
import type { MotionQuirk, PitchForm, SignQuirk } from "./pitcherProfile.ts"
import { awaitingReturn, drawPitchBall, drawReturnThrow, flightMs, receiveDelay, returnPose } from "./pitchBall"
import { baseTiming, drawBasePlay, type BasePlay } from "./basePlay"
import { drawRunnerCameras } from "./runnerCamera"
import { walkOff, TURN_AT, EXIT_AT } from "./walkOff"
import { drawLeadOff } from "./runnerSprite"
import { drawCatcher } from "./catcherSprite"
import { drawUmpire, UMPIRE_CALL_MS, type UmpireCall } from "./umpireSprite"
import { CALLS, sfx } from "./ballSound"
import PlayResult from "./PlayResult"
import { useEffect, useRef, useState, type RefObject } from "react"
import { useResetOnChange } from "../../hooks/useResetOnChange"
import { drawPitcher, RELEASE_AT, throwingHand } from "./pitcherSprite"
import { PITCH_INTERVAL_MS, batterReactions, habitOf, pullsFoul, swingMotion, type PitcherReaction } from "./swingMotion"
import { drawBatter, LOADED_AT } from "./batterSprite"

const PITCH_COLOR: Record<string, string> = {
  fastball: "#ff4444",
  cutter: "#ff8c00",
  sinker: "#f59e0b",
  curveball: "#3b82f6",
  slider: "#a855f7",
  changeup: "#22c55e",
  splitter: "#06b6d4",
  forkball: "#14b8a6",
  knuckleball: "#d6d3d1",
  "knuckle curve": "#6366f1",
  screwball: "#ec4899",
}
function pitchColor(t: string): string { return PITCH_COLOR[t.toLowerCase()] ?? "#aaaaaa" }

export type PitchDot = {
  flight?: import("../../sim/pitchFlight").PitchFlight
  timingError?: number
  shape?: PitchShape
  px: number; pz: number
  pitchType: string; outcome: string
  mx?: number; mz?: number
  escape?: "wild_pitch" | "passed_ball"
  velo?: number
}

const ZL = -0.83, ZR = 0.83, ENG_ZB = 1.5, ENG_ZT = 3.5

const PITCH_FULL: Record<string, string> = {
  fastball: "Fastball", cutter: "Cutter", sinker: "Sinker",
  curveball: "Curveball", slider: "Slider", changeup: "Changeup", splitter: "Splitter",
  forkball: "Forkball", knuckleball: "Knuckleball", "knuckle curve": "Knuckle curve", screwball: "Screwball",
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
  breaksFromFirst?: boolean
  breaksFromSecond?: boolean
  breaksFromThird?: boolean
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
  // The windup or coming set before that; startTime is when it ends.
  prelude?: number
  signShare?: number
  liftShare?: number
  duration: number
  swingSounded?: boolean
  pendingDot: PitchDot | null
  // Where this pitch ends up, kept after the dot has landed
  target: PitchDot | null
  pendingSwing: SwingInfo | null
  pendingPlayResult: string
  gestures?: ReturnType<typeof batterReactions>
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n))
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
  reaction,
  incoming,
  batHand = "R",
  batterName = "",
  pitchHand = "R",
  pitcherStyle,
  pitcherHabit: identityHabit,
  pitcherForm,
  prelude = 0,
  signQuirk,
  signMs = 0,
  motionQuirk,
  liftMs = 0,
  batterStyle,
  playResult,
  swing,
  pitcherColor,
  pitcherSecondaryColor = "#1e293b",
  pitcherAccentColor = "#ffffff",
  batterColor = "#1e293b",
  batterAccentColor = "#ffffff",
  batterSecondaryColor,
  runnerSecondaryColor,
  orderRef,
  momentumRef,
  runnerOnFirst,
  runnerOnThird,
  runnerOnSecond,
  hasRunners = runnerOnSecond,
  runnerColor = "#dc2626",
  steal,
  pickoff,
  umpireSignal,
  hideOverlay,
  frozen = false,
  speed = 1,
  skinOf,
  defense,
  secondSkin,
  dugout = -1,
  hideBatter = false,
}: {
  reaction?: PitcherReaction
  history: PitchDot[]
  incoming?: PitchDot
  batHand?: "L" | "R"
  batterName?: string
  pitchHand?: "L" | "R"
  /** How this pitcher and batter look (from the simulator); without it the common motion is drawn */
  pitcherStyle?: number[]
  pitcherHabit?: number
  pitcherForm?: PitchForm
  /** Milliseconds at 1x of motion before the delivery (see preludeMs). */
  prelude?: number
  signQuirk?: SignQuirk
  /** Part of `prelude` spent on the sign quirk */
  signMs?: number
  motionQuirk?: MotionQuirk
  /** Part of `prelude` spent on the slow leg lift */
  liftMs?: number
  batterStyle?: number[]
  playResult?: string
  swing?: SwingInfo | null
  pitcherColor?: string
  pitcherSecondaryColor?: string
  pitcherAccentColor?: string
  batterColor?: string
  batterAccentColor?: string
  /** The offence's cap colour: helmets and trousers match what the same team wears in the field. */
  batterSecondaryColor?: string
  runnerSecondaryColor?: string
  orderRef: RefObject<HTMLDivElement | null>
  momentumRef: RefObject<HTMLDivElement | null>
  runnerOnFirst: string | null
  runnerOnThird: string | null
  runnerOnSecond?: boolean
  hasRunners?: boolean
  runnerColor?: string
  steal?: Extract<BasePlay, { success: boolean }> | null
  pickoff?: PickoffInfo | null
  /** A call the plate umpire signals for a steal or pickoff; `id` changes for each new one. */
  umpireSignal?: { call: "safe" | "out"; id: number } | null
  // Lets the parent hide the STRIKE/BALL/FOUL overlay when it's showing its
  // own announcement (steal, pickoff, substitution) at the same position —
  // those don't arrive via a new `incoming` pitch, so this component has no
  // other way to know it should step aside.
  hideOverlay?: boolean
  /** Stops the scene where it is (an ABS review); the clock resumes from that moment. */
  frozen?: boolean
  /** Replay speed; the delivery and the flight shorten with it. */
  speed?: number
  /** A player's skin colour by name, and who is in each defensive position. */
  skinOf?: (name: string | null | undefined, batting?: boolean) => string | undefined
  defense?: Partial<Record<string, string>>
  secondSkin?: string
  /** Which side of the screen the batting team's bench is on: -1 third base, 1 first base. */
  dugout?: -1 | 1
  hideBatter?: boolean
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
  const preludeRef = useRef(prelude)
  const signShareRef = useRef(0)
  const liftShareRef = useRef(0)
  const speedRef = useRef(speed)
  const frozenRef = useRef(frozen)
  const historyRef = useRef(history)
  const runnerOnSecondRef = useRef(runnerOnSecond)
  const runnerColorRef = useRef(runnerColor)
  const baseRef = useRef<{ event: BasePlay; startTime: number; sounded: boolean } | null>(null)
  const signalRef = useRef<{ call: "safe" | "out"; id: number } | null>(null)
  const [outcomeLabel, setOutcomeLabel] = useState<string | null>(null)
  const [swingDisplay, setSwingDisplay] = useState<SwingInfo | null>(null)

  useEffect(() => { swingRef.current = swing ?? null }, [swing])
  useEffect(() => { speedRef.current = speed }, [speed])
  useEffect(() => {
    preludeRef.current = prelude
    signShareRef.current = prelude ? signMs / prelude : 0
    liftShareRef.current = prelude ? liftMs / prelude : 0
  }, [prelude, signMs, liftMs])
  useEffect(() => { frozenRef.current = frozen }, [frozen])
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
    const event = pickoff ?? steal
    baseRef.current = event ? { event, startTime: performance.now(), sounded: false } : null
  }, [pickoff, steal])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    let cameraSlot = { x: 0, y: 0, width: 0, height: 0 }
    let lastRender = 0
    const resize = () => {
      lastRender = 0 // resizing clears the canvas, so draw on the next frame
      const rect = canvas.getBoundingClientRect()
      const order = orderRef.current?.getBoundingClientRect()
      const momentum = momentumRef.current?.getBoundingClientRect()
      if (order && momentum) {
        cameraSlot = { x: order.left - rect.left, y: order.bottom - rect.top,
          width: Math.min(order.width, momentum.width), height: momentum.top - order.bottom }
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      // Measuring a panel must not clear the current frame.
      const width = Math.max(1, Math.floor(rect.width * dpr))
      const height = Math.max(1, Math.floor(rect.height * dpr))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
    resizeObserver?.observe(canvas)
    if (orderRef.current) resizeObserver?.observe(orderRef.current)
    if (momentumRef.current) resizeObserver?.observe(momentumRef.current)
    resize()

    let callStart = -Infinity
    let callKind: UmpireCall = "strike"
    let lastSignalId = -1

    let frozenAt: number | null = null
    const render = (now: number) => {
      rafRef.current = requestAnimationFrame(render)
      const anim = animRef.current
      // Frozen: keep the last frame on the canvas, and when it resumes move every start time
      // forward by the time spent stopped so nothing jumps ahead.
      if (frozenRef.current) {
        if (frozenAt === null) frozenAt = now
        return
      }
      if (frozenAt !== null) {
        const gap = now - frozenAt
        frozenAt = null
        anim.startTime += gap
        if (baseRef.current) baseRef.current.startTime += gap
        if (Number.isFinite(callStart)) callStart += gap
        lastRender = 0
      }
      const pace = 600 / anim.windup
      const basePlay = baseRef.current
      const isAnimating =
        anim.active ||
        now - anim.startTime < anim.windup + anim.duration + (reaction?.scene === "plate" ? 2050 : 1200) / pace ||
        (now - callStart) * pace < UMPIRE_CALL_MS ||
        (signalRef.current !== null && signalRef.current.id !== lastSignalId) ||
        !!basePlay
      // Between pitches the batter still waggles the bat, so keep drawing often enough to look smooth.
      const minInterval = isAnimating ? 15 : 30
      if (now - lastRender < minInterval) return
      lastRender = now

      const w = canvas.clientWidth || 854
      const h = canvas.clientHeight || 480
      const uniforms = { offense: runnerColorRef.current, accent: batterAccentColor,
        defense: pitcherColor ?? "#475569", cap: pitcherSecondaryColor, trim: pitcherAccentColor,
        runnerCap: runnerSecondaryColor,
        skinOf, positions: defense }
      if (basePlay) {
        const t = (now - basePlay.startTime) * speedRef.current
        const { call, out, steal } = baseTiming(basePlay.event)
        drawBasePlay(ctx, w, h, basePlay.event, t, pitcherColor ?? "#475569", pitcherSecondaryColor,
          pitcherAccentColor, runnerColorRef.current, batterAccentColor, runnerSecondaryColor, {
            // A steal is thrown by the catcher, a pickoff by the pitcher.
            thrower: skinOf?.(defense?.["success" in basePlay.event ? "C" : "P"]),
            receiver: skinOf?.(defense?.[{ first: "1B", second: "2B", third: "3B", home: "C" }[basePlay.event.base]]),
            runner: skinOf?.(basePlay.event.runner, true),
          })
        drawRunnerCameras(ctx, cameraSlot, runnerOnFirst, runnerOnThird, uniforms,
          { lead: 1, after: 0, play: basePlay.event, time: t })
        if (!basePlay.sounded && t >= call) {
          basePlay.sounded = true
          sfx("call", undefined, out ? CALLS["GROUND OUT"] : steal ? CALLS["STOLEN BASE"] : CALLS.PICKOFF)
        }
        return
      }
      // Legacy signal without runner data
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
      const flightT = clamp01((elapsed - anim.windup) / anim.duration)
      // The body keeps following through after the release, holds, then resets
      const delivery = anim.windup / RELEASE_AT
      const delivering = anim.target !== null && elapsed < delivery + 550 / pace
      const deliveryT = delivering ? clamp01(elapsed / delivery) : 0
      const recover = delivering ? clamp01(((elapsed - delivery) * pace - 250) / 300) : 0

      drawSecondBasePlate(ctx, secondBasePoint.x, secondBasePoint.y, boxScale)

      if (runnerOnSecondRef.current) {
        // Use the pitch clock, including the portion after the ball arrives.
        const live = anim.target
        drawLeadOff(ctx, secondBasePoint.x, secondBasePoint.y, boxScale,
          runnerColorRef.current ?? "#dc2626",
          live ? Math.max(0, elapsed) / anim.windup : 0,
          live ? (elapsed - anim.windup - anim.duration) / anim.windup : -1,
          !!anim.pendingSwing?.breaksFromSecond, runnerSecondaryColor, secondSkin)
      }

      const pitcherSpot = { x: mound.x, y: mound.y + 23 * boxScale, scale: 0.34 * boxScale }
      const sinceHit = (elapsed - anim.windup - anim.duration) * pace
      const rise = clamp01((sinceHit - 465) / 255)
      const back = clamp01((sinceHit - 1390) / 320)
      // Use the player identity for his set position and routines. Style is the fallback for
      // standalone scenes without a roster.
      const pitcherHabit = identityHabit ?? habitOf((pitcherStyle ?? []).join(","))
      let pitcherReact = reaction?.scene === "plate" && anim.target ? {
        kind: reaction.kind,
        amount: rise * rise * (3 - 2 * rise) * (1 - back * back * (3 - 2 * back)),
        ms: sinceHit,
      } : undefined
      if (!pitcherReact && anim.target && !reaction && (pitcherHabit + historyRef.current.length) % 3 === 0) {
        const lead = clamp01((sinceHit - 300) / 220)
        const tail = clamp01((sinceHit - 1100) / 220)
        pitcherReact = {
          kind: 4 + (pitcherHabit >>> 3) % 3,
          amount: lead * lead * (3 - 2 * lead) * (1 - tail * tail * (3 - 2 * tail)),
          ms: sinceHit,
        }
      }
      const throwBack = anim.target ? returnPose(anim.target, anim.pendingSwing, sinceHit) : 0
      const motion = {
        awaitingReturn: !!anim.target && awaitingReturn(anim.target, anim.pendingSwing, sinceHit),
        pitchType: anim.target?.pitchType ?? "", velo: anim.target?.velo,
        stretch: !!hasRunners, form: pitcherForm, style: pitcherStyle,
        sign: signQuirk, signShare: anim.signShare, liftShare: anim.liftShare, motion: motionQuirk,
        intro: !delivering ? 0 : anim.prelude ? clamp01(1 + elapsed / anim.prelude) : 1, react: pitcherReact, habit: pitcherHabit,
      }
      const releasePoint = throwingHand(pitcherSpot.x, pitcherSpot.y, pitcherSpot.scale, pitchHand, RELEASE_AT, motion)
      const glove = drawPitcher(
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
        skinOf?.(defense?.P),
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
      const load = anim.target !== null ? LOADED_AT * clamp01(elapsed / anim.windup) : 0
      const recoveryMs = PITCH_INTERVAL_MS - (anim.windup + anim.duration) * pace
      const leaving = anim.target && (anim.gestures?.strikeout ?? -1) >= 0 && sinceHit >= TURN_AT
      const batting = swingMotion(anim.target, anim.target ? anim.pendingSwing : null, load,
        leaving ? TURN_AT : sinceHit, recoveryMs, anim.gestures?.strikeout, anim.gestures,
        { kind: habitOf(batterName) % 4, clock: now })
      // Include the stride toward first and the bat on the ground at the outer edge.
      const batterScale = Math.min(1.25 * boxScale, h * 0.39 / 96, w * 0.21 / 76)
      const sideSpace = cameraSlot.width ? cameraSlot.x + cameraSlot.width : 0
      const boxOffset = Math.min(96 * boxScale, w / 2 - 76 * batterScale,
        Math.max(78 * boxScale, w / 2 - sideSpace - 60 * batterScale))
      const batterX = plateX + (flip ? -boxOffset : boxOffset)
      const nameScale = Math.min(boxScale, h / 300)
      const batterFeet = Math.min(plateY + 14 * boxScale, h - 20 * nameScale)
      // The sprite offsets the barrel above or below the target for a miss.
      const crossing = anim.target
        ? mapPitchToCamera(anim.target, zone, flip)
        : undefined
      // After strike three the batter stays put for a moment, then walks to his bench.
      const paintBatter = () => {
        drawBatter(
          ctx,
          batterX,
          batterFeet,
          batterScale,
          batHand,
          batting.t,
          batterColor,
          batterAccentColor,
          crossing,
          batting,
          batterStyle,
          batterSecondaryColor,
          skinOf?.(batterName, true),
          leaving && anim.gestures
            ? walkOff(sinceHit, batHand === "L" ? -dugout : dugout, anim.gestures.departure, anim.gestures.walkingSpeed)
            : undefined,
        )
      }
      // Drawn before the catcher, also on the walk back: the batter passes behind, never over him.
      if (!hideBatter && (!leaving || sinceHit < EXIT_AT)) paintBatter()
      if (!hideBatter && !leaving) {
        drawBatterName(ctx, batterX, batterFeet + 11 * nameScale, batterDisplayName(batterName, batHand), nameScale, batterColor)
      }

      const thrown = anim.target && sinceArrival * pace < 1200
      const afterPlate = sinceHit
      const delay = anim.target ? receiveDelay(anim.target, anim.pendingSwing) : 0
      const catcherScale = batterScale * 0.95
      const mitt = drawCatcher(ctx, plateX, plateY, h, catcherScale, pitcherColor ?? "#475569", pitcherSecondaryColor, pitcherAccentColor, {
        target: thrown ? crossing : undefined,
        flight: flightT,
        sinceArrival: thrown ? afterPlate - delay : -1,
        velo: anim.target?.velo,
        escape: anim.target?.escape,
        low: (anim.target?.pz ?? 2) < 1.1,
        foul: anim.pendingSwing?.detail === "FOUL",
        catches: !anim.pendingSwing || anim.pendingSwing.detail === "MISS",
        throwBack,
        skin: skinOf?.(defense?.C),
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
        if (dot.velo) {
          // Lift the label clear of the helmet without moving the pitch marker.
          const nearBatter = Math.abs(p.x - batterX) < 60 + 28 * batterScale
          drawPitchLabel(ctx, dot, p.x, nearBatter ? Math.min(p.y, batterFeet - 104 * batterScale) : p.y)
        }
      }

      if (anim.target && crossing && afterPlate < 480) {
        const pull = batterX >= plateX ? 1 : -1
        drawPitchBall(ctx, anim.target, anim.pendingSwing, afterPlate, {
          from: releasePoint, plate: crossing, mitt, zone, w, h, scale: boxScale,
          hand: pitchHand === "R" ? 1 : -1,
          foulDirection: pullsFoul(anim.target.px, anim.target.pz) ? pull : -pull,
          ground: { plate: plateY, mound: mound.y + 23 * boxScale },
        })
      }

      if (anim.target && crossing) {
        drawReturnThrow(ctx, anim.target, anim.pendingSwing, afterPlate, {
          from: glove, mitt, hand: mitt.hand, releaseHand: mitt.releaseHand,
          scale: boxScale, side: pitchHand === "R" ? 1 : -1,
        })
      }

      if (anim.active && afterPlate >= 0 && anim.pendingSwing?.detail === "MISS" && !anim.swingSounded) {
        anim.swingSounded = true
        sfx("swing")
      }
      if (anim.active && afterPlate >= delay) {
        anim.active = false
        if (anim.pendingDot) {
          historyRef.current = [...historyRef.current, anim.pendingDot]
          const label = pitchOutcomeLabel(anim.pendingDot, anim.pendingPlayResult)
          setOutcomeLabel(label)
          if (label && label in CALLS) sfx("call", undefined, CALLS[label as keyof typeof CALLS])
          if (label === "STRIKE" || label === "STRIKEOUT" || label === "FOUL" || label === "BALL") {
            callStart = now
            callKind = label === "FOUL" ? "foul" : label === "BALL" ? "ball"
              : label === "STRIKEOUT" ? (anim.pendingSwing ? "swingK" : "calledK") : "strike"
          }
          setSwingDisplay(anim.pendingSwing)
          // Sound and the video script listen for the catch and for contact
          if (!anim.pendingSwing || anim.pendingSwing.detail === "MISS") {
            if (!anim.pendingDot.escape) window.dispatchEvent(new CustomEvent("jbl-catch", { detail: { velo: anim.pendingDot.velo } }))
          } else {
            window.dispatchEvent(new CustomEvent("jbl-hit", {
              detail: { ev: anim.pendingSwing.ev, foul: anim.pendingSwing.detail === "FOUL" },
            }))
          }
          anim.pendingDot = null
        }
      }

      // The plate umpire, at the edge of the frame opposite the batter
      if ((now - callStart) * pace < UMPIRE_CALL_MS) {
        const umpX = flip ? plateX + frameW * 0.4 : plateX - frameW * 0.54
        drawUmpire(ctx, umpX, h + 6 * boxScale, batterScale * 0.95 * 0.55, callKind, (now - callStart) * pace)
      }
      drawRunnerCameras(ctx, cameraSlot, runnerOnFirst, runnerOnThird, uniforms, {
        lead: anim.target ? clamp01(elapsed / anim.windup) : 0,
        after: clamp01(sinceArrival * pace / 360),
        first: anim.pendingSwing?.breaksFromFirst,
        third: anim.pendingSwing?.breaksFromThird,
      })
    }

    rafRef.current = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafRef.current)
      resizeObserver?.disconnect()
    }
  }, [reaction, orderRef, momentumRef, batHand, batterName, pitchHand, pitcherStyle, identityHabit, pitcherForm, signQuirk, motionQuirk, batterStyle, hasRunners, runnerOnFirst, runnerOnThird, pitcherColor, pitcherSecondaryColor, pitcherAccentColor, batterColor, batterAccentColor, batterSecondaryColor, runnerSecondaryColor, skinOf, defense, secondSkin, dugout, hideBatter])

  useEffect(() => {
    if (!incoming) return
    const clearFrame = requestAnimationFrame(() => {
      setOutcomeLabel(null)
      setSwingDisplay(null)
    })

    const pace = Math.max(0.5, speedRef.current)

    animRef.current = {
      active: true,
      startTime: performance.now() + preludeRef.current / pace,
      prelude: preludeRef.current / pace,
      signShare: signShareRef.current,
      liftShare: liftShareRef.current,
      windup: 600 / pace,
      duration: flightMs(incoming.velo, incoming.pitchType) / pace,
      pendingDot: incoming,
      target: incoming,
      pendingSwing: swingRef.current,
      pendingPlayResult: playResult ?? "",
      gestures: batterReactions(batterName, incoming, historyRef.current, playResult ?? ""),
    }
    return () => cancelAnimationFrame(clearFrame)
  }, [incoming, pitchHand, playResult, batterName])

  const outcomeMeta: Record<string, { color: string; shadow: string }> = {
    STRIKE: { color: "#f87171", shadow: "#7f1d1d" },
    BALL: { color: "#60a5fa", shadow: "#1e3a8a" },
    FOUL: { color: "#facc15", shadow: "#78350f" },
    STRIKEOUT: { color: "#f87171", shadow: "#7f1d1d" },
    "FOUR BALL": { color: "#60a5fa", shadow: "#1e3a8a" },
  }
  const om = outcomeLabel ? outcomeMeta[outcomeLabel] : null
  const swingOnlyLabel = !outcomeLabel && swingDisplay ? swingDisplay.label : null
  const showPitchOverlay = !steal && !pickoff && !hideOverlay && ((outcomeLabel && om) || swingOnlyLabel)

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

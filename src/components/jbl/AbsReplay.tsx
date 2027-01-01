import { flightSample, type PitchFlight } from "../../sim/pitchFlight"
import { useEffect, useRef, useState } from "react"

// "Replay" of a challenged pitch from other cameras, like the ABS review graphic on a broadcast:
// a side view of the pitch's flight to the plate and the catcher's view of where it crossed the
// zone. Times use requestAnimationFrame / performance.now only, so the highlight video's virtual
// clock drives it like everything else.

const ZONE_HALF_WIDTH = 0.73
const ZONE_BOTTOM = 1.55
const ZONE_TOP = 3.5
const BALL_RADIUS_FT = 0.12
const RELEASE_HEIGHT_FT = 5.9
const RELEASE_DISTANCE_FT = 54.5

export type AbsReplayPitch = {
  px: number
  pz: number
  flight?: PitchFlight
  mx?: number
  mz?: number
  velo?: number
  pitchType: string
}

type Props = {
  pitch: AbsReplayPitch
  /** The umpire's call, and whether the challenge changed it. */
  call: "ball" | "strike"
  overturned: boolean
  by: "batter" | "pitcher" | "catcher"
  left: number
  /** How long the replay runs, in ms (already divided by the replay speed). */
  durationMs: number
  /** Wait this long first, so the pitch itself can finish. */
  startDelayMs: number
  /** Called with true when the replay starts (stop the game) and false when it ends. */
  onPhase?: (running: boolean) => void
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))

function flightSeconds(velo = 90) {
  return RELEASE_DISTANCE_FT / (Math.max(68, Math.min(110, velo || 90)) * 5280 / 3600 * 0.95)
}

// Height and distance from the plate of the ball at fraction t of its flight, in feet.
function path(pitch: AbsReplayPitch, t: number) {
  if (pitch.flight) return flightSample(pitch.flight, t)
  const s = t + 0.05 * t * (1 - t)
  const kind = pitch.pitchType.toLowerCase()
  const late = kind === "forkball" ? 2.5 : kind === "splitter" ? 2 : kind === "slider" || kind === "cutter" ? 1.5 : 1
  const bend = s * (1 - s ** late)
  const gravity = 16.087 * flightSeconds(pitch.velo) ** 2 * t * (1 - t)
  const dz = gravity - (pitch.mz ?? 0) / 12 * bend
  return {
    dist: RELEASE_DISTANCE_FT * (1 - s),
    z: mix(RELEASE_HEIGHT_FT, pitch.pz, s) + dz,
    x: pitch.px * s,
  }
}

export default function AbsReplay({ pitch, call, overturned, by, left, durationMs, startDelayMs, onPhase }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  // The verdict stays hidden until the ball has landed and the replay reaches its result.
  const [revealed, setRevealed] = useState(false)
  const phase = useRef(onPhase)
  useEffect(() => {
    phase.current = onPhase
  })
  // The caller builds `pitch` anew on every render; restarting the replay for each of those
  // would never let it begin, so the animation depends on the values, not the object.
  const { px, pz, mx, mz, velo, pitchType, flight: trajectory } = pitch
  // The decision after the challenge: the call stands unless it was overturned.
  const finalStrike = (call === "strike") !== overturned

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!el || !ctx) return
    const dpr = window.devicePixelRatio || 1
    const W = 880
    const H = 360
    el.width = W * dpr
    el.height = H * dpr
    const shot: AbsReplayPitch = { px, pz, mx, mz, velo, pitchType, flight: trajectory }
    const mounted = performance.now()
    let frame = 0
    let running = false
    let shown = false

    const draw = () => {
      const sinceMount = performance.now() - mounted
      if (sinceMount < startDelayMs) {
        frame = requestAnimationFrame(draw)
        return
      }
      if (!running) {
        running = true
        setVisible(true)
        phase.current?.(true)
      }
      const elapsed = sinceMount - startDelayMs
      const p = clamp(elapsed / durationMs)
      // 0..0.42 the flight, then the result.
      const flight = clamp(p / 0.42)
      const reveal = smooth((p - 0.42) / 0.12)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      const green = "#22c55e"
      const red = "#ef4444"
      const verdict = finalStrike ? green : red

      // ── Side view (left) ──
      const sx = (dist: number) => 40 + (1 - dist / 60) * 440
      const sz = (z: number) => 300 - z * 44
      ctx.fillStyle = "rgba(255,255,255,0.06)"
      ctx.fillRect(20, 20, 480, 320)
      ctx.strokeStyle = "rgba(255,255,255,0.25)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(20, sz(0))
      ctx.lineTo(500, sz(0))
      ctx.stroke()
      // Zone at the plate: a bar from the knees to the letters.
      ctx.fillStyle = "rgba(255,255,255,0.12)"
      ctx.fillRect(sx(0) - 7, sz(ZONE_TOP), 14, sz(ZONE_BOTTOM) - sz(ZONE_TOP))
      ctx.strokeStyle = "rgba(255,255,255,0.8)"
      ctx.lineWidth = 2
      ctx.strokeRect(sx(0) - 7, sz(ZONE_TOP), 14, sz(ZONE_BOTTOM) - sz(ZONE_TOP))
      ctx.fillStyle = "rgba(255,255,255,0.55)"
      ctx.font = "700 13px sans-serif"
      ctx.textAlign = "right"
      ctx.fillText("PITCHER", 120, 36)
      ctx.textAlign = "left"
      ctx.fillText("SIDE VIEW", 30, 336)

      // Trail then ball.
      ctx.lineWidth = 3
      ctx.lineCap = "round"
      ctx.strokeStyle = "rgba(255,255,255,0.45)"
      ctx.beginPath()
      const steps = 40
      for (let i = 0; i <= steps; i++) {
        const q = path(shot, (i / steps) * flight)
        if (i === 0) ctx.moveTo(sx(q.dist), sz(q.z))
        else ctx.lineTo(sx(q.dist), sz(q.z))
      }
      ctx.stroke()
      const head = path(shot, flight)
      ctx.beginPath()
      ctx.arc(sx(head.dist), sz(head.z), 7, 0, Math.PI * 2)
      ctx.fillStyle = reveal > 0 ? verdict : "#fff"
      ctx.fill()

      // ── Catcher's view (right) ──
      const cx = (x: number) => 500 + 190 + x * 80
      const cz = (z: number) => 330 - (z - 0.6) * 78
      ctx.fillStyle = "rgba(255,255,255,0.06)"
      ctx.fillRect(510, 20, 350, 320)
      ctx.strokeStyle = "rgba(255,255,255,0.25)"
      ctx.lineWidth = 1
      for (const z of [ZONE_BOTTOM + (ZONE_TOP - ZONE_BOTTOM) / 3, ZONE_BOTTOM + 2 * (ZONE_TOP - ZONE_BOTTOM) / 3]) {
        ctx.beginPath()
        ctx.moveTo(cx(-ZONE_HALF_WIDTH), cz(z))
        ctx.lineTo(cx(ZONE_HALF_WIDTH), cz(z))
        ctx.stroke()
      }
      for (const x of [-ZONE_HALF_WIDTH / 3, ZONE_HALF_WIDTH / 3]) {
        ctx.beginPath()
        ctx.moveTo(cx(x), cz(ZONE_BOTTOM))
        ctx.lineTo(cx(x), cz(ZONE_TOP))
        ctx.stroke()
      }
      ctx.strokeStyle = reveal > 0 ? verdict : "rgba(255,255,255,0.9)"
      ctx.lineWidth = 3
      ctx.strokeRect(cx(-ZONE_HALF_WIDTH), cz(ZONE_TOP), 2 * ZONE_HALF_WIDTH * 80, (ZONE_TOP - ZONE_BOTTOM) * 78)
      // Plate.
      ctx.fillStyle = "rgba(255,255,255,0.7)"
      ctx.beginPath()
      ctx.moveTo(cx(-0.71), 322)
      ctx.lineTo(cx(0.71), 322)
      ctx.lineTo(cx(0.71), 330)
      ctx.lineTo(cx(0), 338)
      ctx.lineTo(cx(-0.71), 330)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = "rgba(255,255,255,0.55)"
      ctx.font = "700 13px sans-serif"
      ctx.textAlign = "left"
      ctx.fillText("CATCHER'S VIEW", 522, 336)

      // The ball nearing the plate, then where it crossed, at its real size.
      const nearT = flight
      const depth = trajectory ? 1 / (1 + 3 * head.dist / (trajectory.xyz[1] / 1000)) : 1
      const travelling = trajectory && nearT < 1
      const bx = cx(travelling ? head.x * depth : shot.px)
      const bz = cz(travelling ? mix(2.5, head.z, depth) : shot.pz)
      const growth = trajectory ? depth : mix(0.35, 1, smooth(nearT))
      ctx.globalAlpha = 0.35 + 0.65 * smooth(nearT * 1.5)
      ctx.beginPath()
      ctx.arc(bx, bz, BALL_RADIUS_FT * 80 * growth * (1 + 0.5 * (1 - reveal)), 0, Math.PI * 2)
      ctx.fillStyle = reveal > 0 ? verdict : "#fff"
      ctx.fill()
      ctx.globalAlpha = 1
      if (reveal > 0) {
        ctx.strokeStyle = verdict
        ctx.lineWidth = 3
        ctx.globalAlpha = reveal * (0.65 + 0.35 * Math.sin(elapsed / 140))
        ctx.beginPath()
        ctx.arc(bx, bz, 20 + 6 * reveal, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      if (!shown && reveal >= 0.5) {
        shown = true
        setRevealed(true)
      }

      if (p < 1) {
        frame = requestAnimationFrame(draw)
      } else {
        phase.current?.(false)
        running = false
      }
    }
    draw()
    return () => {
      cancelAnimationFrame(frame)
      if (running) phase.current?.(false)
    }
  }, [px, pz, mx, mz, velo, pitchType, trajectory, finalStrike, durationMs, startDelayMs])

  const who = { batter: "Batter", pitcher: "Pitcher", catcher: "Catcher" }[by]
  const verdictText = finalStrike ? "STRIKE" : "BALL"
  return (
    <div className="overflow-hidden rounded-2xl bg-black/85 text-white shadow-2xl ring-1 ring-white/15" style={{ visibility: visible ? "visible" : "hidden" }}>
      <div className="flex items-center justify-between bg-white/10 px-4 py-2">
        <span className="text-sm font-black uppercase tracking-[0.2em] text-gray-300">ABS Challenge · Replay</span>
        <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
          {who} · {left} left
        </span>
      </div>
      <canvas ref={canvas} className="block w-full" style={{ aspectRatio: "880 / 360" }} />
      <div className="flex items-center justify-center gap-3 px-4 py-2.5">
        <span className="text-xs font-bold uppercase tracking-widest text-gray-400">Umpire: {call}</span>
        <span className="text-gray-600">→</span>
        {revealed ? (
          <span
            className="text-lg font-black tracking-widest"
            style={{ color: finalStrike ? "#22c55e" : "#ef4444", animation: "fadeInPop 0.25s ease-out both" }}
          >
            {overturned ? "OVERTURNED · " : "CALL STANDS · "}{verdictText}
          </span>
        ) : (
          <span className="text-lg font-black tracking-widest text-gray-500">REVIEWING…</span>
        )}
      </div>
    </div>
  )
}

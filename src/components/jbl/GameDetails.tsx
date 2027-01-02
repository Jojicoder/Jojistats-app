import { alignment, placeRecordedFielder } from "./defense"
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useSearchParams } from "react-router-dom"
import AbsReplay from "./AbsReplay"
import StrikeZoneView, { type PitchDot, type SwingInfo } from "../record/StrikeZoneView"
import FieldView from "../record/FieldView"
import { PITCH_INTERVAL_MS, pitcherReactions } from "../record/swingMotion"
import { playKind } from "../record/fieldPlay"
import { fieldTimeline } from "../record/fieldTimeline"
import { teamBadge, teamColors } from "./teamTheme"
import JBLScoreboard from "./JBLScoreboard"
import HeroBanner from "./HeroBanner"
import FormReport from "./FormReport"
import BoxScore, { PlayerLink } from "./BoxScore"
import { formLevel } from "./formLevel"
import { onDark } from "./onDark"
import { playCaption } from "./callouts"
import { fixRunnerAdvances } from "./runnerAdvances"
import { getJblStats, type JblSeasonStats } from "../../api/jbl"
import { CALLS, sfx, useBallSound } from "../record/ballSound"
import { gameStorageKey, isGameRevealed, markGameWatched } from "./gameReveal"
import { pitcherProfile, preludeMs, quirkMs, liftMs } from "../record/pitcherProfile"
import { findPlayerId } from "./playerId"
import DueUpCutIn from "./DueUpCutIn"
import { loadBusiness } from "./businessData"
import { boardsOn } from "./business"
import { dueUpBatters } from "./dueUp"
import type {
  AdvanceEvent,
  GameData,
  GameEvent,
  HalfInningEvent,
  LogEntry,
  PickoffEvent,
  PitchEvent,
  PlayEvent,
  StolenBaseEvent,
  SubstitutionEvent,
} from "./types"

function halfLabel(inning: number, isTop: boolean) {
  return `${isTop ? "TOP" : "BOT"} ${inning}`
}

function pitchOutcomeLabel(outcome: string) {
  if (outcome === "called strike") return "Called Strike"
  if (outcome === "swinging strike") return "Swinging Strike"
  if (outcome === "in play") return "In Play"
  if (outcome === "foul") return "Foul"
  if (outcome === "ball") return "Ball"
  return outcome
}

function resultEmoji(result: string) {
  const r = result.toLowerCase()
  if (r.includes("home run")) return "💥"
  if (r.includes("triple")) return "🔺"
  if (r.includes("double")) return "🔷"
  if (r.includes("single")) return "⚾"
  if (r.includes("walk")) return "🚶"
  if (r.includes("strikes out") || r.includes("strikeout") || r.includes("strike out")) return "🌀"
  if (r.includes("error")) return "❌"
  return "·"
}

function BatterResultChip({ result }: { result: string }) {
  const r = result.toLowerCase()
  const isHR  = r.includes("home run")
  const is3B  = r.includes("triple")
  const is2B  = r.includes("double")
  const is1B  = r.includes("single")
  const isBB  = r.includes("walk")
  const isK   = r.includes("strikes out") || r.includes("strikeout") || r.includes("strike out")
  const isErr = r.includes("error")
  const label = isHR ? "HR" : is3B ? "3B" : is2B ? "2B" : is1B ? "1B" : isBB ? "BB" : isK ? "K" : isErr ? "E" : "O"
  const color =
    isHR  ? "text-yellow-400 border-yellow-400/60" :
    is3B  ? "text-blue-400 border-blue-400/60" :
    is2B  ? "text-blue-300 border-blue-300/60" :
    is1B  ? "text-green-400 border-green-400/60" :
    isBB  ? "text-sky-400 border-sky-400/60" :
    isK   ? "text-red-400 border-red-400/60" :
    isErr ? "text-orange-400 border-orange-400/60" :
            "text-gray-500 border-gray-600"
  return (
    <span className={`inline-flex items-center justify-center text-[10px] font-black border rounded px-1 py-0.5 leading-none ${color}`}>
      {label}
    </span>
  )
}

function CountDots({ n, max, activeColor, dotSize = "h-2 w-2", inactiveColor = "bg-gray-200" }: {
  n: number; max: number; activeColor: string; dotSize?: string; inactiveColor?: string
}) {
  return (
    <span className="flex gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={`inline-block ${dotSize} rounded-full ${i < n ? activeColor : inactiveColor}`} />
      ))}
    </span>
  )
}

function pitchTypeLabel(type: string) {
  const text = type.replace(/[_-]/g, " ")
  return text ? text[0].toUpperCase() + text.slice(1) : "Pitch"
}

function pitchTypeShort(type: string) {
  const normalized = type.toLowerCase()
  if (normalized === "fastball") return "FB"
  if (normalized === "curveball") return "CB"
  if (normalized === "changeup") return "CH"
  if (normalized === "splitter") return "SP"
  if (normalized === "forkball") return "FO"
  if (normalized === "knuckleball") return "KN"
  if (normalized === "knuckle curve") return "KC"
  if (normalized === "screwball") return "SC"
  return pitchTypeLabel(type).slice(0, 2).toUpperCase()
}

function pitchTone(type: string) {
  const normalized = type.toLowerCase()
  if (normalized === "fastball") return "#ef4444"
  if (normalized === "cutter") return "#f97316"
  if (normalized === "sinker") return "#f59e0b"
  if (normalized === "curveball") return "#3b82f6"
  if (normalized === "slider") return "#a855f7"
  if (normalized === "changeup") return "#22c55e"
  if (normalized === "splitter") return "#06b6d4"
  if (normalized === "forkball") return "#14b8a6"
  if (normalized === "knuckleball") return "#d6d3d1"
  if (normalized === "knuckle curve") return "#6366f1"
  if (normalized === "screwball") return "#ec4899"
  return "#94a3b8"
}

function ReplayIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      <path fill="currentColor" d="M5 3.2v9.6L12.4 8 5 3.2Z" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      <path fill="currentColor" d="M4 3h2.6v10H4V3Zm5.4 0H12v10H9.4V3Z" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      <path fill="currentColor" d="M8 2.4a5.6 5.6 0 1 1-5.25 3.65l1.42.53A4.08 4.08 0 1 0 8 3.92H5.9l1.42 1.42-1.07 1.07L3 3.16 6.25 0l1.07 1.07L5.98 2.4H8Z" />
    </svg>
  )
}

function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      {active ? (
        <path fill="currentColor" d="M6.4 2H4.9v2.9H2v1.5h4.4V2Zm3.2 0v4.4H14V4.9h-2.9V2H9.6ZM2 9.6v1.5h2.9V14h1.5V9.6H2Zm7.6 0V14h1.5v-2.9H14V9.6H9.6Z" />
      ) : (
        <path fill="currentColor" d="M2 2h4.4v1.5H4.6l2.6 2.6-1.1 1.1-2.6-2.6v1.8H2V2Zm7.6 0H14v4.4h-1.5V4.6L9.9 7.2 8.8 6.1l2.6-2.6H9.6V2ZM6.1 8.8l1.1 1.1-2.6 2.6h1.8V14H2V9.6h1.5v1.8l2.6-2.6Zm3.8 0 2.6 2.6V9.6H14V14H9.6v-1.5h1.8L8.8 9.9l1.1-1.1Z" />
      )}
    </svg>
  )
}

function AnimatedScore({
  value,
  color,
  active,
  label,
}: {
  value: number
  color: string
  active: boolean
  label: string
}) {
  return (
    <span
      key={`${label}-${value}-${active ? "scored" : "idle"}`}
      className={active ? "jbl-score-pop" : "inline-block"}
      style={active ? { color } : undefined}
    >
      {value}
    </span>
  )
}

function runsScoredCount(value: PlayEvent["runsScored"] | number[] | undefined): number {
  if (Array.isArray(value)) return value.length
  return value ?? 0
}

function playAnimationDelay(ev: PlayEvent, game?: GameData): number {
  if (!ev.hit || ev.hit.traj.length < 2) return 2400
  const defenders = game ? defenseNames(game, ev) : {}
  const code = Object.keys(defenders).find(key => defenders[key] === ev.fielder)
  return fieldTimeline(ev.hit.traj.map(([x, y, z]) => ({ x, y, z })),
    ev.result, ev.hit.la, ev.hit.ev, ev.runnerAdvances, code, game?.venue, game?.fence,
    ev.throwError && { to: ev.throwError.to, by: Object.keys(defenders).find(key => defenders[key] === ev.throwError!.by), extraBase: ev.throwError.extraBase }).totalAnimMs
}

function chanceLabel(bases: PitchEvent["bases"]) {
  if (bases.first && bases.second && bases.third) return "Bases Loaded"
  if (bases.second && bases.third) return "2 RISP"
  if (bases.third) return "Runner on 3rd"
  if (bases.second) return "RISP"
  if (bases.first && bases.third) return "Corners"
  if (bases.first && bases.second) return "Two On"
  if (bases.first) return "Runner on 1st"
  return "Bases Empty"
}

// How much longer the last play stays up before the result replaces the field.
const FINAL_HOLD_MS = 1500

function eventDelay(ev: GameEvent, speed: number, game?: GameData): number {
  const base =
    ev.type === "half_inning"  ? 700 :
    ev.type === "pitch"        ? PITCH_INTERVAL_MS :
    ev.type === "stolen_base"  ? 1800 :
    ev.type === "pickoff"      ? 1400 :
    ev.type === "substitution" ? 2200 :
    ev.type === "play"         ? playAnimationDelay(ev, game) :
    1200
  return Math.max(50, base / speed)
}

function contactGrade(ev?: number): { detail: string; tone: string; color: string; metric?: string } {
  if (ev === undefined) return { detail: "MEET",   tone: "bg-emerald-500 text-white", color: "#10b981" }
  if (ev >= 100)        return { detail: "BARREL", tone: "bg-emerald-500 text-white", color: "#10b981", metric: `${ev.toFixed(0)} mph` }
  if (ev >= 88)         return { detail: "HARD",   tone: "bg-lime-500 text-white",    color: "#84cc16", metric: `${ev.toFixed(0)} mph` }
  if (ev >= 72)         return { detail: "SOLID",  tone: "bg-amber-500 text-white",   color: "#f59e0b", metric: `${ev.toFixed(0)} mph` }
  return                       { detail: "SOFT",   tone: "bg-sky-500 text-white",     color: "#38bdf8", metric: `${ev.toFixed(0)} mph` }
}

function swingStatus(pitch?: PitchEvent, nextPlay?: PlayEvent): SwingInfo | null {
  if (!pitch) return null
  if (pitch.outcome === "in play") {
    const contact = contactGrade(nextPlay?.hit?.ev)
    const breaks = (base: "first" | "second" | "third") =>
      !!nextPlay && playKind(nextPlay.result) !== "caught" && nextPlay.runnerAdvances.some(a =>
        a.from === base && a.to !== base && a.result !== "held")
    return { label: "MEET", ...contact,
      breaksFromFirst: breaks("first"), breaksFromSecond: breaks("second"), breaksFromThird: breaks("third"),
      ev: nextPlay?.hit?.ev, la: nextPlay?.hit?.la, sa: nextPlay?.hit?.sa }
  }
  if (pitch.outcome === "foul") {
    return { label: "SWING", detail: "FOUL", tone: "bg-amber-500 text-white", color: "#f59e0b" }
  }
  if (pitch.outcome === "swinging strike") {
    return { label: "SWING", detail: "MISS", tone: "bg-red-500 text-white", color: "#ef4444" }
  }
  return null
}

type PlayOutMeta = PlayEvent & {
  outsBefore?: number
  outsAfter?: number
  outRunners?: string[]
}

type PitcherMiniLine = {
  pitches: number
  strikeouts: number
  runs: number
}

function playOutCount(ev: PlayEvent): number {
  const runnerOuts = ev.runnerAdvances.filter(a => a.result === "out").length
  if (runnerOuts > 0) return runnerOuts

  const meta = ev as PlayOutMeta
  if (typeof meta.outsBefore === "number" && typeof meta.outsAfter === "number") {
    return Math.max(0, meta.outsAfter - meta.outsBefore)
  }

  const result = ev.result.toLowerCase()
  if (result.includes("triple play")) return 3
  if (result.includes("double play")) return 2
  if (result.includes("out")) return 1
  return 0
}

function playOutAnnouncement(ev: PlayEvent): { label: string; sub: string; color: string } | null {
  const result = ev.result.toLowerCase()
  if (result.includes("strikes out") || result.includes("strikeout") || result.includes("strike out")) return null

  const outs = playOutCount(ev)
  if (outs <= 0) return null

  const meta = ev as PlayOutMeta
  const outNames = meta.outRunners?.length
    ? meta.outRunners
    : ev.runnerAdvances.filter(a => a.result === "out").map(a => a.runner)
  const sub = outNames.length ? outNames.join(", ") : `${ev.batter} - ${ev.result}`

  if (outs >= 3) return { label: "TRIPLE PLAY", sub, color: "#ef4444" }
  if (outs === 2) return { label: "DOUBLE PLAY", sub, color: "#f97316" }
  return { label: "OUT", sub, color: "#94a3b8" }
}

function pitcherMiniLine(events: GameEvent[], upTo: number, pitcherName: string): PitcherMiniLine {
  let pitches = 0
  let strikeouts = 0
  let runs = 0
  for (let i = 0; i < upTo; i++) {
    const ev = events[i]
    if (ev.type === "pitch" && ev.pitcher === pitcherName) pitches++
    if (ev.type === "play" && ev.pitcher === pitcherName) {
      if (ev.result.toLowerCase().includes("strikes out")) strikeouts++
      runs += runsScoredCount(ev.runsScored)
    }
  }
  return { pitches, strikeouts, runs }
}

function pitcherThrowHand(events: GameEvent[], pitcherName: string): "L" | "R" | null {
  const pitch = events.find((e): e is PitchEvent => e.type === "pitch" && e.pitcher === pitcherName)
  return pitch?.pitchHand ?? null
}

function defenseNames(game: GameData, ev: PitchEvent | PlayEvent | null): Partial<Record<string, string>> {
  if (!ev) return {}
  const exported = ev.isTop ? game.homeDefense : game.awayDefense
  const team = ev.isTop ? game.home : game.away
  const natural = new Map(game.boxScore?.batters.filter(row => row.team === team).map(row => [row.name, row.position]))
  const fielders = exported ?? alignment(ev.isTop ? game.homeLineup : game.awayLineup, natural)
  const spots = { ...fielders, P: ev.pitcher }
  if (ev.type !== "play" || !ev.hit) return spots
  return placeRecordedFielder(spots, ev.fielder, ev.hit, ev.result, game.venue, game.fence, ev.fielderId, !!exported, ev.fielder ? natural.get(ev.fielder) : undefined)
}

// SPEED: pitch=900ms, play=1800ms, inning=700ms
const GAME_SPEED = 1

function announceLogEntry(ev: AdvanceEvent | StolenBaseEvent | PickoffEvent | SubstitutionEvent): Extract<LogEntry, { kind: "announce" }> {
  if (ev.type === "advance") {
    const label = { wild_pitch: "Wild pitch", passed_ball: "Passed ball", balk: "Balk" }[ev.reason]
    return { kind: "announce", text: `${label} — ${ev.runner} to ${ev.base}`, emoji: "⚾" }
  }
  if (ev.type === "stolen_base") {
    return ev.success
      ? { kind: "announce", text: `${ev.runner} steals ${ev.base}`, emoji: "💨" }
      : { kind: "announce", text: `${ev.runner} caught stealing`, emoji: "🚫" }
  }
  if (ev.type === "pickoff") {
    return ev.out
      ? { kind: "announce", text: `Pickoff — ${ev.runner} out at ${ev.base}`, emoji: "🎯" }
      : { kind: "announce", text: `Pickoff attempt — ${ev.runner} safe`, emoji: "↩️" }
  }
  const label = ev.subType === "pitching" ? "Pitching change"
    : ev.subType === "batting" ? "Pinch hitter"
    : ev.subType === "running" ? "Pinch runner"
    : "Substitution"
  return { kind: "announce", text: `${label}: ${ev.playerIn} for ${ev.playerOut}`, emoji: "🔄" }
}

// An ABS challenge replay starts once the pitch has finished (normal-speed ms), then stays on screen this long.
const ABS_START_MS = 1250
// Added to the usual delay while the next batters are cut in (not before the first pitch of the game).
const CUTIN_HOLD_MS = 2500
const challengeMs = (broadcast: boolean) => broadcast ? 4200 : 2800

// Broadcast pace: the game itself is unchanged, but there is room to breathe between pitches,
// after a result, between batters and innings. Normal-speed milliseconds added on top of the
// usual delay (divided by the replay speed like everything else).
const PACE_KEY = "jbl-pace"

function broadcastPause(current: GameEvent | null, next: GameEvent | undefined): number {
  if (!current) return 1200
  if (current.type === "pitch") {
    if (current.outcome === "in play") return 0
    let ms = 700
    if (current.strikes === 2 || current.balls === 3) ms += 350
    if (next?.type === "pitch" && next.batter !== current.batter) ms += 600
    return ms
  }
  if (current.type === "play") {
    let ms = 1500
    if (current.runsScored > 0) ms += 1500
    if (/strikeout|walk/i.test(current.result)) ms += 500
    return ms
  }
  if (current.type === "half_inning") return 1000
  return 900
}

// ABS challenges a team has left: a two-segment bar under the team name.
function AbsBar({ left, color, align, bonus }: { left: number; color: string; align: "left" | "right"; bonus?: boolean }) {
  return (
    <span
      className={`mt-1 flex h-1 w-full max-w-[84px] gap-1 ${align === "right" ? "ml-auto" : ""}`}
      title={`ABS challenges left: ${left}${bonus ? " (extra-inning bonus)" : ""}`}
    >
      {[0, 1].map(i => (
        <span key={i} className="h-full flex-1 rounded-full" style={{ background: i < left ? (bonus ? "#fbbf24" : color) : "rgba(255,255,255,0.18)" }} />
      ))}
    </span>
  )
}

function challengeText(ch: NonNullable<PitchEvent["challenge"]>): string {
  const who = { batter: "Batter", pitcher: "Pitcher", catcher: "Catcher" }[ch.by]
  const to = ch.call === "strike" ? "ball" : "strike"
  return `ABS challenge by ${who}: ${ch.overturned ? `${ch.call} → ${to}, overturned` : `${ch.call} stands`}`
}

function buildLog(events: GameEvent[], upTo: number): LogEntry[] {
  const log: LogEntry[] = []
  for (let i = 0; i < upTo; i++) {
    const ev = events[i]
    if (ev.type === "half_inning") {
      log.push({ kind: "inning", label: halfLabel(ev.inning, ev.isTop) })
    } else if (ev.type === "pitch" && ev.outcome !== "in play") {
      log.push({ kind: "pitch", text: `${ev.pitchType[0].toUpperCase() + ev.pitchType.slice(1)} — ${pitchOutcomeLabel(ev.outcome)}`, isInPlay: false })
      if (ev.challenge) log.push({ kind: "announce", text: challengeText(ev.challenge), emoji: "🎯" })
    } else if (ev.type === "play") {
      log.push({ kind: "play", text: `${ev.batter} — ${ev.result}${ev.runsScored > 0 ? ` (${ev.runsScored}R)` : ""}`, emoji: resultEmoji(ev.result), runs: ev.runsScored })
    } else if (ev.type === "advance" || ev.type === "stolen_base" || ev.type === "pickoff" || ev.type === "substitution") {
      const { text, emoji } = announceLogEntry(ev)
      log.push({ kind: "announce", text, emoji })
    }
  }
  return log
}

function Decisions({ game }: { game: GameData }) {
  const rows = [
    ["W", game.winPitcher, "bg-emerald-50 text-emerald-700"],
    ["L", game.lossPitcher, "bg-red-50 text-red-600"],
    ["SV", game.savePitcher, "bg-blue-50 text-blue-700"],
  ] as const
  const available = rows.filter(([, name]) => name)
  const team = (name: string) => game.boxScore?.pitchers.find((p) => p.name === name)?.team
  if (available.length === 0) return null

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Decisions</p>
      <div className={`mt-3 grid gap-3 ${
        available.length === 1
          ? "sm:grid-cols-1"
          : available.length === 2
          ? "sm:grid-cols-2"
          : "sm:grid-cols-3"
      }`}>
        {available.map(([label, name, badgeClass]) => (
          <div key={label} className="flex items-center gap-2">
            <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${badgeClass}`}>
              {label}
            </span>
            <p className="truncate text-sm font-bold text-gray-900">
              {name && team(name) ? <PlayerLink name={name} team={team(name)!} /> : name}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function GameDetails({ game, isVisible }: { game: GameData; isVisible: boolean }) {
  const events = useMemo(() => fixRunnerAdvances(game.events), [game.events])
  const gameKey = gameStorageKey(game.gameId, game.away, game.home, game.date)
  const storageKey = `jbl-game-idx-${gameKey}`

  const [idx, setIdx] = useState(() => {
    const saved = localStorage.getItem(storageKey)
    return saved ? Math.min(parseInt(saved, 10), events.length) : 0
  })
  const [log, setLog] = useState<LogEntry[]>(() => buildLog(events, idx))
  const [speed, setSpeed] = useState(GAME_SPEED)
  // Broadcast pace is the default. ?pace=fast (or broadcast) decides for this visit;
  // otherwise the last choice made here is kept.
  const [broadcast, setBroadcast] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("pace")
    if (asked) return asked !== "fast"
    try { return localStorage.getItem(PACE_KEY) !== "fast" } catch { return true }
  })
  const toggleBroadcast = () => setBroadcast(on => {
    try { localStorage.setItem(PACE_KEY, on ? "fast" : "broadcast") } catch { /* private mode */ }
    return !on
  })
  const [paused, setPaused] = useState(false)
  // An ABS review stops the scene behind it.
  const [absFrozen, setAbsFrozen] = useState(false)
  const [nativeFullscreen, setNativeFullscreen] = useState(false)
  // Phones (iPhone Safari) cannot fullscreen a page element, so the replay then fills the screen itself.
  const [pageFullscreen, setPageFullscreen] = useState(false)
  const isFullscreen = nativeFullscreen || pageFullscreen
  const [soundOn, toggleSound] = useBallSound()
  const [announcement, setAnnouncement] = useState<{ label: string; sub: string; color: string } | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const orderRef = useRef<HTMLDivElement>(null)
  const momentumRef = useRef<HTMLDivElement>(null)
  const liveViewRef = useRef<HTMLDivElement>(null)
  const staffRef = useRef<HTMLDivElement>(null)
  // Season stats up to the day before this game (never including it), for the batter and pitcher cards.
  const [seasonStats, setSeasonStats] = useState<JblSeasonStats | null>(null)
  useEffect(() => {
    let cancelled = false
    const year = Number(game.date.slice(0, 4))
    if (!Number.isFinite(year) || game.gameId?.startsWith("debug-")) return
    getJblStats(year).then(result => { if (!cancelled) setSeasonStats(result && result.throughDate < game.date ? result : null) }).catch(() => {})
    return () => { cancelled = true }
  }, [game.date, game.gameId])

  // The boards change hands when a sponsor walks away.
  const [sponsors, setSponsors] = useState<(string | null)[]>()
  useEffect(() => {
    let cancelled = false
    const year = Number(game.date.slice(0, 4))
    if (!Number.isFinite(year) || game.gameId?.startsWith("debug-")) return
    loadBusiness(year).then(clubs => {
      const club = clubs.find(c => c.venue === game.venue)
      if (!cancelled) setSponsors(club && boardsOn(club, game.date))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [game.date, game.gameId, game.venue])

  // Announcements are otherwise only cleared by whatever event happens to
  // come next in the stream, which left some (pickoffs, substitutions late
  // in a game) stuck on screen indefinitely. A flat timeout guarantees every
  // message goes away on its own.
  useEffect(() => {
    if (!announcement) return
    const timer = setTimeout(() => setAnnouncement(null), 1800)
    return () => clearTimeout(timer)
  }, [announcement])

  const { lastPitch, lastPlay, lastHalf, halfIsMostRecent } = useMemo(() => {
    let lastPitch: PitchEvent | undefined
    let lastPlay: PlayEvent | undefined
    let lastHalf: HalfInningEvent | undefined
    // Whichever of pitch/play/half_inning we hit *first* scanning backward
    // is the most recent of the three — tracked separately from the
    // individual lookups above so we can tell "the last thing that
    // happened was the half-inning starting" apart from "there's an older
    // half_inning marker further back than the last pitch/play".
    let mostRecentType: "pitch" | "play" | "half_inning" | null = null
    for (let i = idx - 1; i >= 0; i--) {
      const e = events[i]
      if (!lastPitch && e.type === "pitch") lastPitch = e as PitchEvent
      if (!lastPlay  && e.type === "play")  lastPlay  = e as PlayEvent
      if (!lastHalf  && e.type === "half_inning") lastHalf = e as HalfInningEvent
      if (!mostRecentType && (e.type === "pitch" || e.type === "play" || e.type === "half_inning")) {
        mostRecentType = e.type
      }
      if (lastPitch && lastPlay && lastHalf) break
    }
    return { lastPitch, lastPlay, lastHalf, halfIsMostRecent: mostRecentType === "half_inning" }
  }, [events, idx])

  // The replay reaching the last event is not yet the end on screen: the deciding play is still
  // being animated, so the game is called final only once it has had its time.
  const [finishing, setFinishing] = useState(false)
  const isDone        = idx >= events.length && !finishing

  // Someone actually watched this specific game through to the end — lets
  // the schedule list reveal its score early instead of waiting for the
  // shared nightly reveal window.
  useEffect(() => {
    if (isDone) markGameWatched(gameKey)
  }, [isDone, gameKey])

  // The last out is on screen: announce the end of the game
  useEffect(() => {
    if (isDone && events.length > 0) sfx("call", undefined, CALLS["GAME SET"])
  }, [isDone, events.length])

  const currentEvent = idx > 0 ? events[idx - 1] : null
  const previousEvent = idx > 1 ? events[idx - 2] : null
  // A one-line caption for the plate appearance that has just ended, built only from events up to it.
  const caption = useMemo(() => currentEvent?.type === "play" ? playCaption(events, idx - 1) : null, [events, idx, currentEvent])
  const eventState = currentEvent?.type === "stolen_base" || currentEvent?.type === "pickoff"
    || currentEvent?.type === "advance" || currentEvent?.type === "pitch" || currentEvent?.type === "play"
    || (currentEvent?.type === "substitution" && currentEvent.subType === "running")
    ? currentEvent
    : null
  const currentScore  = eventState?.score ?? lastPlay?.score ?? lastPitch?.score ?? lastHalf?.score ?? { away: 0, home: 0 }
  // Extra innings may start with an automatic runner. If the half_inning
  // marker is the most recent event (i.e. we just landed at the top of an
  // inning, whether by normal advance or by jumping to it in the
  // scoreboard), bases/outs must reset here rather than falling through to
  // whatever a pitch/play from the *previous* half last recorded.
  const currentBases = useMemo(
    () => eventState
      ? eventState.bases
      : halfIsMostRecent
        ? lastHalf?.bases ?? { first: null, second: null, third: null }
        : lastPitch?.bases ?? lastPlay?.bases ?? { first: null, second: null, third: null },
    [eventState, halfIsMostRecent, lastPitch, lastPlay, lastHalf]
  )
  const currentOuts   = eventState
    ? eventState.outs
    : halfIsMostRecent
      ? 0
      : lastPitch?.outs ?? lastPlay?.outs ?? 0
  const currentInning = lastHalf?.inning ?? 1
  const currentTop    = lastHalf?.isTop  ?? true

  // The scoreboard must not spoil the replay: lineScore/finalScore/events are
  // the *final* result however far the replay has got. A game whose result is
  // already public can still be shown in full on request.
  const resultIsPublic = isGameRevealed(game.date, gameKey)
  // A link ending in ?result=1 opens the finished game's result and box score directly
  const [searchParams] = useSearchParams()
  const resultLink = searchParams.get("result") === "1"
  const [showResult, setShowResult] = useState(resultLink)
  const revealed = isDone || (resultIsPublic && showResult)
  const resultRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (resultLink && revealed) resultRef.current?.scrollIntoView({ block: "start" })
  }, [resultLink, revealed])
  const halfOrder = (inning: number, isTop: boolean) => inning * 2 + (isTop ? 0 : 1)
  const scoreboardLineScore = useMemo(() => {
    if (revealed) return game.lineScore
    const currentOrder = halfOrder(currentInning, currentTop)
    // The half being played shows what has scored so far: the total less the earlier innings.
    const mask = (arr: (number | null)[], isTop: boolean, total: number) =>
      arr.map((v, i) => {
        const order = halfOrder(i + 1, isTop)
        if (order < currentOrder) return v
        if (order > currentOrder) return null
        return total - arr.slice(0, i).reduce<number>((sum, runs) => sum + (runs ?? 0), 0)
      })
    return {
      away: mask(game.lineScore.away, true, currentScore.away),
      home: mask(game.lineScore.home, false, currentScore.home),
    }
  }, [revealed, game.lineScore, currentInning, currentTop, currentScore.away, currentScore.home])
  const scoreboardFinalScore = revealed ? game.finalScore : currentScore
  const scoreboardEvents = revealed ? events : events.slice(0, idx)

  const pitcher       = currentEvent?.type === "play" ? currentEvent.pitcher : lastPitch?.pitcher ?? lastPlay?.pitcher ?? ""
  const batter        = currentEvent?.type === "play" ? currentEvent.batter : lastPitch?.batter ?? lastPlay?.batter ?? ""
  const balls         = lastPitch?.balls   ?? 0
  const strikes       = lastPitch?.strikes ?? 0
  const pickoffEvent = currentEvent?.type === "pickoff" ? currentEvent : null
  const scoringSide = (currentEvent?.type === "play" && currentEvent.runsScored > 0)
    || (currentEvent?.type === "advance" && currentEvent.base === "home")
    ? currentEvent.isTop ? "away" : "home"
    : null

  // What to expect from the two men facing each other (2027+ games)
  const pitching = game.traits?.[pitcher]?.pitch
  const pitcherTag = [pitching?.plan, pitching?.putaway && `Out pitch: ${pitching.putaway}`].filter(Boolean).join(" · ")
  const batterTag = game.traits?.[batter]?.bat?.approach

  // Day form of the two teams, for the small arrow beside a name (2027+ games)
  const dayForm = useMemo(() => {
    const sides = game.form ? [game.form.away, game.form.home] : []
    return new Map(sides.flatMap((side) => [...side.lineup, ...side.bench, ...side.pitchers]).map((e) => [e.name, e.form]))
  }, [game.form])

  // ── Strike zone: 現在の打席の全投球ドット ─────────────────────────────
  const { pitchHistory, lastP } = useMemo(() => {
    const searchEnd = currentEvent?.type === "play" ? idx - 1 : idx
    let lastPlayIdx = -1
    for (let i = searchEnd - 1; i >= 0; i--) {
      if (events[i].type === "play" || events[i].type === "half_inning") { lastPlayIdx = i; break }
    }
    const atBatPitches = events.slice(lastPlayIdx + 1, idx).filter(
      (e): e is PitchEvent => e.type === "pitch" && (e as PitchEvent).px !== undefined
    )
    const pitchHistory: PitchDot[] = atBatPitches.slice(0, -1).map(p => ({
      px: p.flight && p.batHand !== "L" ? -p.px! : p.px!, pz: p.pz!,
      pitchType: p.pitchType, outcome: p.outcome, mx: p.mx, mz: p.mz,
    }))
    return { pitchHistory, lastP: atBatPitches.at(-1) }
  }, [events, idx, currentEvent])
  const throwingName = lastP?.pitcher ?? pitcher
  const throwingTeam = (lastP?.isTop ?? currentTop) ? game.home : game.away
  const recordedStyle = game.styles?.[throwingName]?.pitch
  const profile = useMemo(() => {
    const id = findPlayerId(throwingTeam, throwingName, Number(game.date.slice(0, 4)))?.id
    return pitcherProfile(id ?? throwingName, recordedStyle)
  }, [throwingName, throwingTeam, game.date, recordedStyle])

  // useMemo on lastP object identity: same pitch event → same incoming reference → no re-animation
  const pitchIncoming = useMemo<PitchDot | undefined>(() => {
    if (!lastP) return undefined
    // An escape can advance several runners. Attach only the first signal
    // to its pitch, retaining the same object through all subsequent advances.
    const next = events[events.indexOf(lastP) + 1]
    const escape = next?.type === "advance" && next.reason !== "balk" ? next.reason : undefined
    // StrikeZoneView uses batter-relative x for dodges and mirrors it back
    // for the camera. The engine already supplies catcher coordinates.
    return {
      flight: lastP.flight, shape: profile.shapeFor(lastP.pitchType),
      timingError: lastP.flight ? lastP.swing?.timingError : undefined,
      px: lastP.flight && lastP.batHand !== "L" ? -lastP.px! : lastP.px!, pz: lastP.pz!,
      pitchType: lastP.pitchType, outcome: lastP.outcome, escape,
      mx: lastP.mx, mz: lastP.mz, velo: lastP.velo,
    }
  }, [lastP, events, profile])
  const batHand: "L" | "R" = lastP?.batHand ?? "R"
  const pitchHand: "L" | "R" = lastP?.pitchHand ?? "R"

  // ── in-play pitchを表示した後、次のplayイベントだけ打球画面へ遷移 ─────
  const nextEvent = idx < events.length ? events[idx] : null
  const upcomingPlay = nextEvent?.type === "play" ? nextEvent : undefined
  const displayedPlay = currentEvent?.type === "play" ? currentEvent : upcomingPlay
  const reactions = useMemo(() => pitcherReactions(events), [events])
  const reaction = displayedPlay && reactions.get(displayedPlay)
  // memoize swing: swingStatus returns a new object every call, so without memo
  // any re-render (speed change, tab switch, etc.) would make `swing` a new reference
  // and trigger StrikeZoneView's incoming animation effect, restarting the pitch animation
  const swing = useMemo(() => swingStatus(lastP, displayedPlay), [lastP, displayedPlay])
  const showField =
    currentEvent?.type === "play" &&
    previousEvent?.type === "pitch" &&
    previousEvent.outcome === "in play" &&
    currentEvent.hit !== undefined
  const fieldHit = showField && currentEvent.type === "play" ? currentEvent.hit! : null
  const defenseEvent = currentEvent?.type === "play" ? currentEvent : lastP ?? null
  const lineups = useMemo(() => {
    const order = { away: [...game.awayLineup], home: [...game.homeLineup] }
    for (const event of events.slice(0, idx)) {
      if (event.type !== "substitution" || event.subType === "pitching") continue
      const side = order[event.team]
      const slot = side.indexOf(event.playerOut)
      if (slot >= 0) side[slot] = event.playerIn
    }
    return order
  }, [events, idx, game.awayLineup, game.homeLineup])
  // Who is on the field for this half, so each figure has that player's skin. Before the half's
  // first pitch nothing names them yet, so the first one still to come is used.
  const onField = useMemo(() => {
    const thisHalf = (e: GameEvent): e is PitchEvent | PlayEvent => (e.type === "pitch" || e.type === "play") && e.isTop === currentTop
    const event = events.slice(0, idx).findLast(thisHalf) ?? events.slice(idx).find(thisHalf)
    return { batter: event?.batter, defense: defenseNames({ ...game, awayLineup: lineups.away, homeLineup: lineups.home }, event ?? null) }
  }, [events, idx, currentTop, game, lineups])
  // Two players on opposite teams can share a name, so the caller says which side this one is on.
  const skinOf = useCallback((name: string | null | undefined, batting = false) => {
    if (!name) return undefined
    const season = Number(game.date.slice(0, 4))
    const [offense, defense] = currentTop ? [game.away, game.home] : [game.home, game.away]
    const [own, other] = batting ? [offense, defense] : [defense, offense]
    return (findPlayerId(own, name, season) ?? findPlayerId(other, name, season))?.skin
  }, [game, currentTop])
  const dueUp = useMemo(
    () => currentEvent?.type === "half_inning" && idx > 1
      ? { event: currentEvent, batters: dueUpBatters(game, events, idx, currentEvent.isTop) }
      : null,
    [game, events, idx, currentEvent],
  )
  // Where the batting side's players stand when it takes the field
  const battingSpots = useMemo(() => alignment(currentTop ? lineups.away : lineups.home,
    new Map(game.boxScore?.batters.map(row => [row.name, row.position]))), [game, currentTop, lineups])
  const liveGame = useMemo(() => ({ ...game, awayLineup: lineups.away, homeLineup: lineups.home }), [game, lineups])
  const defenders = useMemo(() => defenseNames(liveGame, defenseEvent), [liveGame, defenseEvent])

  // ── 投手の球数・三振数、バッターの打席履歴 ───────────────────────────────
  const batterResults = useMemo(() => {
    const batterResults: string[] = []
    for (let i = 0; i < idx; i++) {
      const e = events[i]
      if (e.type === "play") {
        const p = e as PlayEvent
        if (batter && p.batter === batter && p.isTop === currentTop) batterResults.push(p.result)
      }
    }
    return batterResults
  }, [events, idx, batter, currentTop])
  const pitchMix = useMemo(() => {
    const pitches = events
      .slice(0, idx)
      .filter((e): e is PitchEvent => e.type === "pitch" && (!pitcher || (e as PitchEvent).pitcher === pitcher))
    const counts = new Map<string, number>()
    for (const pitch of pitches) {
      counts.set(pitch.pitchType, (counts.get(pitch.pitchType) ?? 0) + 1)
    }
    const total = pitches.length
    const mix = Array.from(counts.entries())
      .map(([type, count]) => ({ type, count, pct: total ? Math.round((count / total) * 100) : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
    const recent = pitches.slice(-10).map(pitch => pitch.pitchType)
    const outCounts = new Map<string, number>()
    let previousPitch: PitchEvent | null = null
    for (const ev of events.slice(0, idx)) {
      if (ev.type === "pitch") {
        previousPitch = ev.pitcher === pitcher ? ev : null
        continue
      }
      if (ev.type !== "play" || ev.pitcher !== pitcher || !previousPitch) continue
      const outs = playOutCount(ev)
      if (outs > 0) {
        outCounts.set(previousPitch.pitchType, (outCounts.get(previousPitch.pitchType) ?? 0) + outs)
      }
      previousPitch = null
    }
    const outPitch = Array.from(outCounts.entries())
      .map(([type, outs]) => ({ type, outs }))
      .sort((a, b) => b.outs - a.outs)[0] ?? null
    return { total, mix, recent, outPitch }
  }, [events, idx, pitcher])
  const defendingTeamName = currentTop ? game.home : game.away
  const battingTeamName = currentTop ? game.away : game.home
  const batterLine = useMemo(() => {
    const row = seasonStats?.batters.find(b => b.name === batter && b.team === battingTeamName)
    if (!row || row.ab === 0) return null
    return `${(row.h / row.ab).toFixed(3).replace(/^0/, "")} AVG · ${row.hr} HR · ${row.rbi} RBI`
  }, [seasonStats, batter, battingTeamName])
  const pitcherLines = useMemo(() => {
    const lines = new Map<string, string>()
    for (const row of seasonStats?.pitchers ?? []) {
      if (row.team !== defendingTeamName || row.outs === 0) continue
      lines.set(row.name, `${row.w}-${row.l} · ${(row.er * 27 / row.outs).toFixed(2)} ERA · ${row.so} K`)
    }
    return lines
  }, [seasonStats, defendingTeamName])
  const pitchingStaff = useMemo(() => {
    const staff: Array<{
      name: string
      roleType: "Starter" | "Reliever"
      note: string
      throwHand: "L" | "R" | null
      line: PitcherMiniLine
      current: boolean
    }> = []
    const seen = new Set<string>()

    const firstPitch = events
      .slice(0, Math.max(idx, 1))
      .find((e): e is PitchEvent => e.type === "pitch" && e.isTop === currentTop)
    if (firstPitch) {
      seen.add(firstPitch.pitcher)
      staff.push({
        name: firstPitch.pitcher,
        roleType: "Starter",
        note: "Starter",
        throwHand: pitcherThrowHand(events, firstPitch.pitcher),
        line: pitcherMiniLine(events, idx, firstPitch.pitcher),
        current: firstPitch.pitcher === pitcher,
      })
    }

    for (const ev of events.slice(0, idx)) {
      if (
        ev.type === "substitution" &&
        ev.subType === "pitching" &&
        ev.team === (currentTop ? "home" : "away") &&
        !seen.has(ev.playerIn)
      ) {
        seen.add(ev.playerIn)
        staff.push({
          name: ev.playerIn,
          roleType: "Reliever",
          note: `${halfLabel(ev.inning, ev.isTop)} for ${ev.playerOut}`,
          throwHand: pitcherThrowHand(events, ev.playerIn),
          line: pitcherMiniLine(events, idx, ev.playerIn),
          current: ev.playerIn === pitcher,
        })
      }
    }

    if (pitcher && !seen.has(pitcher)) {
      staff.push({
        name: pitcher,
        roleType: staff.length === 0 ? "Starter" : "Reliever",
        note: "Current pitcher",
        throwHand: pitcherThrowHand(events, pitcher),
        line: pitcherMiniLine(events, idx, pitcher),
        current: true,
      })
    }

    return staff
  }, [currentTop, events, idx, pitcher])
  // Keep the pitcher on the mound in view when the staff list is taller than its box.
  useEffect(() => {
    const box = staffRef.current
    const now = box?.querySelector<HTMLElement>('[data-current="true"]')
    if (!box || !now) return
    const top = now.offsetTop - box.offsetTop
    if (top < box.scrollTop || top + now.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - 8)
    }
  }, [pitchingStaff])
  const momentum = useMemo(() => {
    const battingScore = currentTop ? currentScore.away : currentScore.home
    const fieldingScore = currentTop ? currentScore.home : currentScore.away
    const deficit = fieldingScore - battingScore
    const baseScore =
      (currentBases.first ? 12 : 0) +
      (currentBases.second ? 24 : 0) +
      (currentBases.third ? 34 : 0)
    const countScore = balls * 6 - strikes * 7
    const outsScore = currentOuts === 0 ? 12 : currentOuts === 1 ? 0 : -18
    const scoreScore = deficit > 0 ? Math.min(18, deficit * 6) : Math.max(-14, deficit * 4)
    const value = Math.max(6, Math.min(96, 42 + baseScore + countScore + outsScore + scoreScore))
    const label =
      value >= 78 ? "Threat" :
      value >= 58 ? "Pressure" :
      value >= 38 ? "Building" :
      "Quiet"
    return { value, label, chance: chanceLabel(currentBases) }
  }, [balls, strikes, currentBases, currentOuts, currentScore.away, currentScore.home, currentTop])

  const signMs = quirkMs(profile.sign, pitchHistory.length, profile.habit)
  const runnersOn = !!(currentBases.first || currentBases.second || currentBases.third)
  const legLiftMs = liftMs(profile.motion, runnersOn)
  const pitchPrelude = signMs + preludeMs(profile.form, runnersOn) + legLiftMs

  // 進行位置を localStorage に保存
  useEffect(() => {
    localStorage.setItem(storageKey, String(idx))
  }, [idx, storageKey])

  // auto-advance — paused when game tab is not visible
  useEffect(() => {
    if (idx >= events.length || !isVisible || paused) return
    const ev = events[idx]
    // A play's own delay is how long its animation needs on screen, so it
    // belongs after the play is shown. Before a hit appears, wait only for the
    // pitch that put the ball in play.
    const baseDelay = currentEvent?.type === "play" || currentEvent?.type === "pickoff" || currentEvent?.type === "stolen_base"
      ? eventDelay(currentEvent, speed, liveGame)
      : currentEvent?.type === "pitch" && (ev.type === "pickoff" || ev.type === "stolen_base" || (ev.type === "play" && ev.hit))
        ? eventDelay(currentEvent, speed)
        : eventDelay(ev, speed, liveGame)
    // An ABS challenge gets a moment on screen before play moves on.
    const pause = broadcast ? broadcastPause(currentEvent, ev) / speed : 0
    // Time to see who is due up after the sides change.
    const cutIn = currentEvent?.type === "half_inning" && idx > 1 ? CUTIN_HOLD_MS / speed : 0
    // The pitch on screen first goes through its windup or set.
    const windingUp = currentEvent?.type === "pitch" ? pitchPrelude / speed : 0
    const delay = baseDelay + windingUp + pause + cutIn + (currentEvent?.type === "pitch" && currentEvent.challenge ? challengeMs(broadcast) / speed : 0)
    const timer = setTimeout(() => {
      if (ev.type === "half_inning") {
        // The side change itself is shown by the due-up cut-in.
        setAnnouncement(null)
        sfx("call", undefined, idx > 0 ? CALLS.CHANGE : CALLS["PLAY BALL"])
        setLog(l => [...l, { kind: "inning", label: halfLabel(ev.inning, ev.isTop) }])
      } else if (ev.type === "pitch") {
        // Clear on every pitch (not just non-in-play ones) so a stale
        // banner never sits on screen through the pitch overlay that
        // StrikeZoneView shows at the same spot for the next pitch.
        setAnnouncement(null)
        if (ev.outcome !== "in play") {
          const challenge = ev.challenge
          setLog(l => [...l, {
            kind: "pitch",
            text: `${ev.pitchType[0].toUpperCase() + ev.pitchType.slice(1)} — ${pitchOutcomeLabel(ev.outcome)}`,
            isInPlay: false,
          }, ...(challenge ? [{ kind: "announce" as const, text: challengeText(challenge), emoji: "🎯" }] : [])])
        }
      } else if (ev.type === "play") {
        // Hit plays already get their own result banner from FieldView;
        // only surface an announcement here for the outs it doesn't cover.
        setAnnouncement(ev.hit ? null : playOutAnnouncement(ev))
        setLog(l => [...l, {
          kind: "play",
          text: `${ev.batter} — ${ev.result}${ev.runsScored > 0 ? ` (${ev.runsScored}R)` : ""}`,
          emoji: resultEmoji(ev.result),
          runs: ev.runsScored,
        }])
      } else if (ev.type === "advance" || ev.type === "stolen_base" || ev.type === "pickoff") {
        setAnnouncement(ev.type === "advance" ? {
          label: ev.reason.replace("_", " ").toUpperCase(),
          sub: `${ev.runner} to ${ev.base}`,
          color: "#fbbf24",
        } : null)
        setLog(l => [...l, announceLogEntry(ev)])
      } else if (ev.type === "substitution") {
        const label = ev.subType === "pitching" ? "PITCHING CHANGE"
          : ev.subType === "batting" ? "PINCH HITTER"
          : ev.subType === "running" ? "PINCH RUNNER"
          : "SUBSTITUTION"
        setAnnouncement({ label, sub: `${ev.playerIn} for ${ev.playerOut}`, color: "#818cf8" })
        if (ev.subType === "pitching") sfx("call", undefined, CALLS["PITCHING CHANGE"])
        setLog(l => [...l, announceLogEntry(ev)])
      }
      if (idx + 1 >= events.length) setFinishing(true)
      setIdx(i => i + 1)
    }, delay)
    return () => clearTimeout(timer)
  }, [idx, events, liveGame, speed, currentEvent, isVisible, paused, broadcast, pitchPrelude])

  useEffect(() => {
    if (!finishing || idx < events.length) return
    const timer = setTimeout(() => setFinishing(false), eventDelay(events[events.length - 1], speed, liveGame) + FINAL_HOLD_MS / speed)
    return () => clearTimeout(timer)
  }, [finishing, idx, events, liveGame, speed])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [log])

  useEffect(() => {
    const onFullscreenChange = () => {
      setNativeFullscreen(document.fullscreenElement === liveViewRef.current)
    }
    document.addEventListener("fullscreenchange", onFullscreenChange)
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange)
  }, [])

  const toggleFullscreen = async () => {
    const view = liveViewRef.current
    if (!view) return
    if (pageFullscreen) { setPageFullscreen(false); return }
    if (document.fullscreenElement === view) {
      await document.exitFullscreen()
      return
    }
    try {
      if (typeof view.requestFullscreen !== "function") throw new Error("no fullscreen")
      await view.requestFullscreen()
    } catch {
      setPageFullscreen(true)
    }
  }
  // The page-filling mode holds the page still and leaves on Escape.
  useEffect(() => {
    if (!pageFullscreen) return
    const keys = (event: KeyboardEvent) => { if (event.key === "Escape") setPageFullscreen(false) }
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", keys)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener("keydown", keys)
    }
  }, [pageFullscreen])

  // Jump the replay straight to a half-inning clicked in the scoreboard —
  // pauses it there like scrubbing a video, rather than letting auto-advance
  // immediately carry on past the spot the user wanted to look at.
  const selectHalfInning = (inning: number, isTop: boolean) => {
    const target = events.findIndex(ev => ev.type === "half_inning" && ev.inning === inning && ev.isTop === isTop)
    if (target === -1) return
    // idx marks "everything before this has been processed" — landing
    // exactly on the half_inning event's own index would leave it
    // unprocessed, so currentTop/currentInning (derived by scanning
    // events[0..idx-1]) would still show the *previous* half-inning.
    const landingIdx = target + 1
    setPaused(true)
    setIdx(landingIdx)
    setLog(buildLog(events, landingIdx))
    setAnnouncement(null)
  }

  // From 2027 each team may challenge a ball/strike call twice; every challenge records what is left.
  // In extra innings a team with none left gets one more per inning (the engine grants it at its
  // first challenge of the inning), shown here as `bonus` from the start of that inning.
  const absLeft = useMemo(() => {
    if (game.date < "2027") return null
    const raw = { away: 2, home: 2 }
    const toppedUp = { away: 0, home: 0 } // the extra inning in which each side's bonus challenge was used
    let inning = 1
    for (const event of events.slice(0, idx + 1)) {
      if (event.type === "half_inning") inning = event.inning
    }
    for (const event of events.slice(0, idx)) {
      if (event.type !== "pitch" || !event.challenge) continue
      const side = event.challenge.by === "batter" ? (event.isTop ? "away" : "home") : (event.isTop ? "home" : "away")
      if (event.inning > 9 && raw[side] === 0 && toppedUp[side] !== event.inning) toppedUp[side] = event.inning
      raw[side] = event.challenge.left
    }
    const bonus = (side: "away" | "home") => inning > 9 && raw[side] === 0 && toppedUp[side] !== inning
    return {
      away: bonus("away") ? 1 : raw.away,
      home: bonus("home") ? 1 : raw.home,
      awayBonus: bonus("away"),
      homeBonus: bonus("home"),
    }
  }, [game.date, events, idx])
  const awayShort = game.away.split(" ").slice(-1)[0].toUpperCase()
  const homeShort = game.home.split(" ").slice(-1)[0].toUpperCase()
  const awayUniformColors = teamColors(game.away, "away")
  const homeUniformColors = teamColors(game.home, "home")
  // Brand identity color for text labels (score digits, abbreviations,
  // lineup highlight) — not a uniform simulation, so always the default
  // color set. The away set includes near-white colors for some teams
  // (e.g. Bronx Wolves), which would be invisible as text on a white card.
  const awayColor = teamColors(game.away).primary
  const homeColor = teamColors(game.home).primary
  const scoreFlashColor = scoringSide === "away" ? awayColor : scoringSide === "home" ? homeColor : "transparent"
  // Leave the foul poles and corner outfielders visible on narrower broadcasts.
  const leftPanelScale = fieldHit ? "scale-[.58] @min-[880px]:scale-[.68] @min-[1050px]:scale-[.80] @min-[1240px]:scale-[.92] @min-[1450px]:scale-100" : ""
  const rightPanelScale = fieldHit ? "scale-[.44] @min-[880px]:scale-[.50] @min-[1050px]:scale-[.60] @min-[1240px]:scale-[.68] @min-[1450px]:scale-[.76] @min-[1650px]:scale-[.86] @min-[1920px]:scale-100" : ""
  const scoreFlashStyle = {
    "--jbl-score-flash": `color-mix(in srgb, ${scoreFlashColor} 24%, transparent)`,
  } as CSSProperties & Record<"--jbl-score-flash", string>
  // The defense is whichever team isn't currently batting — their colors
  // dress the pitcher and fielders in the animation.
  const defenseColors = currentTop ? homeUniformColors : awayUniformColors
  // The offense dresses a runner glimpsed taking a lead off second, straight
  // back behind the pitcher.
  const offenseColors = currentTop ? awayUniformColors : homeUniformColors

  return (
    <div className="space-y-4">
      {/* Scoreboard */}
      <div
        className={`relative rounded-2xl bg-white shadow-sm overflow-hidden ${scoringSide ? "jbl-score-flash" : ""}`}
        style={scoreFlashStyle}
      >
        <div className="scoreboard score-band relative z-10 px-4 py-3 border-b-[3px] border-[#ce392d] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="display-type text-lg uppercase tracking-wide text-[#fff4db]">
            JBL Game · {game.date}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {isDone
              ? <span className="text-xs font-bold text-white/85 uppercase tracking-widest">{game.rainShortened ? "Final · Rain" : "Final"}</span>
              : <span className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1 text-xs font-bold text-red-600 uppercase tracking-widest">
                  <span className={`inline-block h-1.5 w-1.5 rounded-full bg-red-500 ${paused ? "" : "animate-pulse"}`} />
                  {paused ? "Paused" : "Live"}
                </span>
            }
            {!isDone && resultIsPublic && (
              <button
                type="button"
                onClick={() => setShowResult((value) => !value)}
                className="inline-flex h-7 items-center rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
              >
                {showResult ? "Hide result" : "Show result"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              disabled={isDone}
              title={paused ? "Resume replay" : "Pause replay"}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ReplayIcon paused={paused} />
              {paused ? "Play" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(storageKey)
                setIdx(0)
                setLog([])
                setAnnouncement(null)
                setPaused(false)
              }}
              title="Restart replay"
              className="inline-flex h-7 items-center justify-center rounded-lg border border-gray-200 bg-white px-2 text-gray-500 transition hover:bg-gray-50 hover:text-gray-700"
            >
              <ResetIcon />
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              title={soundOn ? "Mute the ball" : "Hear the ball"}
              className="inline-flex h-7 items-center rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
            >
              {soundOn ? "Sound on" : "Sound off"}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              disabled={isDone}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen replay"}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FullscreenIcon active={isFullscreen} />
              {isFullscreen ? "Exit" : "Full"}
            </button>
            <button
              type="button"
              onClick={toggleBroadcast}
              aria-pressed={broadcast}
              title="Broadcast pace: more room between pitches, batters and innings"
              className={`h-7 rounded-lg border px-2 text-xs font-bold transition ${broadcast ? "border-green-700 bg-green-700 text-white" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
            >
              Broadcast
            </button>
            <div className="flex rounded-lg bg-gray-100 p-0.5">
              {[0.5, 1, 2, 5].map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`h-6 rounded-md px-2 text-[10px] font-black transition ${speed === s ? "bg-green-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
              >
                ×{s}
              </button>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="sm:hidden">{teamBadge(game.away, "xl")}</span>
            <span className="hidden sm:inline-flex">{teamBadge(game.away, "3xl")}</span>
            <div className="hidden sm:block min-w-0">
              <p className="truncate text-base font-bold text-gray-800">{game.away}</p>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: awayColor }}>{awayShort}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1 text-center">
            <div className="flex items-center gap-2.5 font-mono text-4xl font-black text-gray-800">
              <AnimatedScore value={currentScore.away} color={awayColor} active={scoringSide === "away"} label="away-main" />
              <span className="text-lg font-light text-gray-300">–</span>
              <AnimatedScore value={currentScore.home} color={homeColor} active={scoringSide === "home"} label="home-main" />
            </div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              {isDone ? "—" : halfLabel(currentInning, currentTop)}
            </span>
            {!isDone && (
              <span className="text-xs text-gray-400">{currentOuts} OUT{currentOuts !== 1 ? "S" : ""}</span>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-row-reverse items-center gap-3">
            <span className="sm:hidden">{teamBadge(game.home, "xl")}</span>
            <span className="hidden sm:inline-flex">{teamBadge(game.home, "3xl")}</span>
            <div className="hidden sm:block min-w-0 text-right">
              <p className="truncate text-base font-bold text-gray-800">{game.home}</p>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: homeColor }}>{homeShort}</p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-100 px-4 pb-4 pt-3">
          <JBLScoreboard
            away={game.away}
            home={game.home}
            awayColor={awayColor}
            homeColor={homeColor}
            lineScore={scoreboardLineScore}
            finalScore={scoreboardFinalScore}
            events={scoreboardEvents}
            isGameOver={isDone}
            selectedInning={currentInning}
            selectedIsTop={currentTop}
            onSelectHalfInning={selectHalfInning}
          />
        </div>
      </div>

      {/* The result and box score are there once the replay is over, or when the viewer asks for them */}
      {revealed && (
        <div ref={resultRef} className="scroll-mt-24 space-y-4">
          {game.gameId && !game.gameId.startsWith("debug-") && <HeroBanner gameId={game.gameId} season={Number(game.date.slice(0, 4))} />}
          <Decisions game={game} />
          <BoxScore game={game} />
        </div>
      )}

      {/* Live at-bat status + visualization */}
      {!isDone && (
        <div
          ref={liveViewRef}
          className={`bg-white shadow-sm overflow-hidden -mx-3 lg:-mx-4 ${isFullscreen ? "mx-0 flex h-screen w-screen flex-col bg-slate-950" : ""} ${pageFullscreen ? "fixed inset-0 z-[100] !h-[100dvh]" : ""}`}
        >
        {/* Broadcast scoreboard HUD: a compact strip on phones, above the game so it never covers it */}
          <div
            className={`relative shrink-0 select-none overflow-hidden border-b border-white/10 bg-slate-950 text-white md:hidden ${scoringSide ? "jbl-score-flash" : ""}`}
            style={scoreFlashStyle}
          >
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2.5 py-1">
              <span className="min-w-0 flex flex-col" style={{ opacity: currentTop || !absLeft ? 1 : 0.5 }}>
                <span className="truncate text-[11px] font-black tracking-wide" style={{ color: onDark(awayColor) }}>{awayShort}</span>
                {absLeft
                  ? <AbsBar left={absLeft.away} bonus={absLeft.awayBonus} color={onDark(awayColor)} align="left" />
                  : currentTop && <span className="mt-0.5 h-0.5 w-full max-w-[60px]" style={{ background: onDark(awayColor) }} />}
              </span>
              <span className="flex flex-col items-center leading-none">
                <span className="text-[9px] font-black uppercase tracking-[0.18em] text-gray-400">{halfLabel(currentInning, currentTop)}</span>
                <span className="mt-0.5 whitespace-nowrap font-mono text-2xl font-black text-white tabular-nums">
                  <AnimatedScore value={currentScore.away} color={onDark(awayColor)} active={scoringSide === "away"} label="away-hud" />
                  <span className="mx-1.5 text-lg text-gray-500">-</span>
                  <AnimatedScore value={currentScore.home} color={onDark(homeColor)} active={scoringSide === "home"} label="home-hud" />
                </span>
              </span>
              <span className="min-w-0 flex flex-col" style={{ opacity: !currentTop || !absLeft ? 1 : 0.5 }}>
                <span className="truncate text-right text-[11px] font-black tracking-wide" style={{ color: onDark(homeColor) }}>{homeShort}</span>
                {absLeft
                  ? <AbsBar left={absLeft.home} bonus={absLeft.homeBonus} color={onDark(homeColor)} align="right" />
                  : !currentTop && <span className="ml-auto mt-0.5 h-0.5 w-full max-w-[60px]" style={{ background: onDark(homeColor) }} />}
              </span>
            </div>
            <div className="flex items-center gap-2.5 border-t border-white/10 px-2.5 py-1">
              <div className="relative h-6 w-8 shrink-0">
                <span className={`absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-amber-400 ${currentBases.second ? "bg-amber-400" : ""}`} />
                <span className={`absolute bottom-0 left-0 h-2.5 w-2.5 rotate-45 border border-amber-400 ${currentBases.third ? "bg-amber-400" : ""}`} />
                <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rotate-45 border border-amber-400 ${currentBases.first ? "bg-amber-400" : ""}`} />
              </div>
              <div className="flex shrink-0 flex-col gap-0.5 text-[9px] font-bold leading-none text-gray-400">
                <span className="flex items-center gap-1">B <CountDots n={balls} max={3} activeColor="bg-green-400" dotSize="h-1.5 w-1.5" inactiveColor="bg-gray-600" /></span>
                <span className="flex items-center gap-1">S <CountDots n={strikes} max={2} activeColor="bg-yellow-400" dotSize="h-1.5 w-1.5" inactiveColor="bg-gray-600" /></span>
                <span className="flex items-center gap-1">O <CountDots n={currentOuts} max={2} activeColor="bg-red-500" dotSize="h-1.5 w-1.5" inactiveColor="bg-gray-600" /></span>
              </div>
              <div className="min-w-0 flex-1 text-[10px] leading-tight">
                {pitcher && <p className="truncate"><span className="font-bold text-gray-500">P</span> <span className="font-bold text-white">{pitcher}</span>{pitcherTag && <span className="ml-1 text-amber-300">{pitcherTag}</span>}</p>}
                {batter && <p className="truncate"><span className="font-bold text-gray-500">B</span> <span className="font-bold text-white">{batter}</span>{batterTag && <span className="ml-1 text-sky-300">{batterTag}</span>}</p>}
              </div>
            </div>
          </div>

          {/* 3D view — ページ端まで全幅 */}
          <div className={`@container relative w-full ${isFullscreen ? "flex-1" : "aspect-video"}`}>
            {fieldHit ? (
              <FieldView
                key={`field-${idx}`}
                batterName={batter}
                speed={speed}
                reaction={reaction}
                venue={game.venue}
                sponsors={sponsors}
                fence={game.fence}
                wallColor={homeColor}
                traj={fieldHit.traj}
                exitVelo={fieldHit.ev}
                launchAngle={fieldHit.la}
                sprayAngle={fieldHit.sa}
                result={currentEvent?.type === "play" ? currentEvent.result : undefined}
                swing={swing}
                defenders={defenders}
                fielderCode={Object.keys(defenders).find((code) => defenders[code] === (currentEvent?.type === "play" ? currentEvent.fielder : undefined))}
                throwError={currentEvent?.type === "play" ? currentEvent.throwError : undefined}
                bases={previousEvent?.type === "pitch" ? previousEvent.bases : undefined}
                runnerAdvances={currentEvent?.type === "play" ? currentEvent.runnerAdvances : undefined}
                fielderColor={defenseColors.primary}
                fielderSecondaryColor={defenseColors.secondary}
                fielderAccentColor={defenseColors.accent}
                runnerColor={offenseColors.primary}
                runnerAccentColor={offenseColors.accent}
                runnerSecondaryColor={offenseColors.secondary}
                skinOf={skinOf}
              />
            ) : (
              <StrikeZoneView
                pitcherColor={defenseColors.primary}
                pitcherSecondaryColor={defenseColors.secondary}
                pitcherAccentColor={defenseColors.accent}
                batterColor={offenseColors.primary}
                batterAccentColor={offenseColors.accent}
                batterSecondaryColor={offenseColors.secondary}
                runnerSecondaryColor={offenseColors.secondary}
                reaction={reaction}
                history={pitchHistory}
                incoming={pitchIncoming}
                batHand={batHand}
                batterName={batter}
                pitchHand={pitchHand}
                pitcherStyle={profile.style}
                pitcherHabit={profile.habit}
                pitcherForm={profile.form}
                prelude={pitchPrelude}
                signQuirk={profile.sign}
                signMs={signMs}
                motionQuirk={profile.motion}
                liftMs={legLiftMs}
                batterStyle={game.styles?.[batter]?.bat}
                playResult={displayedPlay?.result}
                swing={swing}
                runnerOnSecond={!!currentBases.second}
                hasRunners={!!(currentBases.first || currentBases.second || currentBases.third)}
                runnerColor={offenseColors.primary}
                pickoff={pickoffEvent}
                steal={currentEvent?.type === "stolen_base" ? currentEvent : null}
                orderRef={orderRef}
                momentumRef={momentumRef}
                runnerOnFirst={currentBases.first}
                runnerOnThird={currentBases.third}
                hideOverlay={!!announcement || !!dueUp}
                frozen={absFrozen}
                speed={speed}
                skinOf={skinOf}
                defense={onField.defense}
                secondSkin={skinOf(currentBases.second, true)}
                // The visitors' bench is on the third-base side, the home team's on the first-base side.
                dugout={currentTop ? -1 : 1}
                hideBatter={!!dueUp}
              />
            )}

            {dueUp && (
              <DueUpCutIn
                key={idx}
                team={dueUp.event.isTop ? game.away : game.home}
                season={Number(game.date.slice(0, 4))}
                inning={halfLabel(dueUp.event.inning, dueUp.event.isTop)}
                batters={dueUp.batters}
                color={offenseColors.primary}
              />
            )}

            {/* Game announcements (substitutions, steals, pickoffs) — kept as its own overlay so it shows over either
                visualization, but styled and positioned identically to the
                pitch-outcome overlay (STRIKE/BALL/FOUL) inside
                StrikeZoneView so every in-game message reads as one system. */}
            {announcement && (
              <div
                className="absolute top-[19%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 pointer-events-none select-none"
                style={{ animation: "fadeInPop 0.18s ease-out forwards" }}
              >
                <span
                  className="font-black tracking-widest whitespace-nowrap"
                  style={{
                    fontSize: "clamp(1.5rem, 9vw, 2.8rem)",
                    color: announcement.color,
                    textShadow: `0 0 22px ${announcement.color}88, 0 2px 8px rgba(0,0,0,0.95)`,
                    opacity: 0.95,
                  }}
                >
                  {announcement.label}
                </span>
                {announcement.sub && (
                  <span
                    className="font-black uppercase tracking-widest"
                    style={{
                      fontSize: "clamp(0.9rem, 5vw, 1.5rem)",
                      color: "#e2e8f0",
                      textShadow: "0 2px 6px rgba(0,0,0,0.9)",
                    }}
                  >
                    {announcement.sub}
                  </span>
                )}
              </div>
            )}

            {caption && !announcement && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 select-none" style={{ animation: "fadeInPop 0.25s ease-out forwards" }}>
                <span
                  className="block rounded-full px-5 py-1.5 text-center text-[clamp(12px,4vw,20px)] uppercase leading-tight tracking-wide text-white shadow-lg ring-1 ring-white/20 md:text-xs lg:text-xl xl:text-2xl"
                  style={{ fontFamily: "var(--font-sans)", fontWeight: 900, fontSizeAdjust: "none", background: caption.tone === "big" ? "rgba(202,138,4,0.92)" : caption.tone === "good" ? "rgba(21,128,61,0.9)" : caption.tone === "bad" ? "rgba(185,28,28,0.9)" : "rgba(15,23,42,0.88)" }}
                >
                  {caption.text}
                </span>
                {caption.sub && (
                  <span className="mx-auto mt-1 block w-max max-w-[90vw] rounded-full bg-slate-900/85 px-3 py-1 text-center text-[11px] font-bold text-white/90 md:text-xs">
                    {caption.sub}
                  </span>
                )}
              </div>
            )}

            {/* ABS challenge on the pitch just thrown: a replay from other cameras, and the result. */}
            {currentEvent?.type === "pitch" && currentEvent.challenge && !announcement && (
              currentEvent.px !== undefined && currentEvent.pz !== undefined ? (
                <div
                  className="absolute left-1/2 top-[6%] z-20 w-[min(92%,820px)] -translate-x-1/2 pointer-events-none select-none"
                  style={{ animation: "fadeInPop 0.18s ease-out forwards" }}
                >
                  <AbsReplay
                    key={idx}
                    pitch={{ flight: currentEvent.flight, px: currentEvent.px, pz: currentEvent.pz, mx: currentEvent.mx, mz: currentEvent.mz, velo: currentEvent.velo, pitchType: currentEvent.pitchType }}
                    call={currentEvent.challenge.call}
                    overturned={currentEvent.challenge.overturned}
                    by={currentEvent.challenge.by}
                    left={currentEvent.challenge.left}
                    durationMs={challengeMs(broadcast) / speed}
                    startDelayMs={ABS_START_MS / speed}
                    onPhase={setAbsFrozen}
                  />
                </div>
              ) : (
                <div className="absolute top-[31%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none select-none">
                  <span className="font-black tracking-widest" style={{ color: currentEvent.challenge.overturned ? "#22c55e" : "#f87171", textShadow: "0 2px 8px rgba(0,0,0,0.95)" }}>
                    ABS CHALLENGE · {currentEvent.challenge.overturned ? "OVERTURNED" : "CALL STANDS"}
                  </span>
                </div>
              )
            )}

            {/* The page header is out of reach in fullscreen, so the few controls needed live here. */}
            {isFullscreen && (
              <div className="absolute bottom-2 right-2 z-30 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaused((value) => !value)}
                  className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-white ring-1 ring-white/20 backdrop-blur"
                >
                  {paused ? "Play" : "Pause"}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-white ring-1 ring-white/20 backdrop-blur"
                >
                  Exit
                </button>
              </div>
            )}

            {/* Batting order with substitutions through the current event. */}
            <div ref={orderRef} className={`absolute top-4 left-4 hidden pointer-events-none select-none overflow-hidden rounded-2xl bg-black/75 text-white md:block origin-top-left ${leftPanelScale}`} style={{ minWidth: 260 }}>
              <div className="bg-white/10 px-5 py-2.5 text-center text-sm font-black tracking-[0.18em] text-gray-300 uppercase">
                {currentTop ? awayShort : homeShort} Order
              </div>
              {batterLine && (
                <div className="border-b border-white/10 px-4 py-1.5 text-center text-xs font-bold text-gray-300">
                  <span className="text-white">{batter}</span> · {batterLine}
                </div>
              )}
              <div className="px-3 py-3 space-y-1">
                {(currentTop ? lineups.away : lineups.home).map((name, i) => {
                  const isCurrent = name === batter
                  return (
                    <div
                      key={name}
                      className={`flex items-center gap-3 rounded-lg px-3 py-1.5 ${isCurrent ? "bg-white/15" : ""}`}
                    >
                      <span className="w-5 shrink-0 text-right font-mono text-sm font-bold text-gray-500">
                        {i + 1}
                      </span>
                      <span
                        className={`flex-1 truncate text-base ${isCurrent ? "font-bold" : "text-gray-300"}`}
                        style={isCurrent ? { color: onDark(currentTop ? awayColor : homeColor) } : undefined}
                      >
                        {name}
                      </span>
                      {dayForm.has(name) && (
                        <span
                          className={`w-5 shrink-0 text-center text-[10px] font-black ${formLevel(dayForm.get(name)!).dark}`}
                          title={formLevel(dayForm.get(name)!).label}
                        >
                          {formLevel(dayForm.get(name)!).arrow}
                        </span>
                      )}
                      <span className="w-8 shrink-0 text-right font-mono text-xs font-bold text-gray-500">
                        {i === 8 ? "DH" : Object.entries(battingSpots).find(([, player]) => player === name)?.[0] ?? ""}
                      </span>
                    </div>
                  )
                })}
                {!!game.injuredList?.length && (
                  <div className="mt-2 border-t border-white/10 px-3 pt-2 text-[11px] leading-snug text-gray-400">
                    <span className="font-black tracking-widest text-red-300">IL</span> {game.injuredList.join(" · ")}
                  </div>
                )}
              </div>
            </div>

            <div ref={momentumRef} className={`absolute bottom-4 left-4 hidden w-[260px] pointer-events-none select-none overflow-hidden rounded-2xl bg-black/75 text-white md:block origin-bottom-left ${leftPanelScale}`}>
              <div className="flex items-center justify-between bg-white/10 px-4 py-2">
                <span className="text-xs font-black uppercase tracking-[0.18em] text-gray-300">Momentum</span>
                <span className="text-xs font-black" style={{ color: onDark(offenseColors.primary) }}>{momentum.label}</span>
              </div>
              <div className="px-4 py-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-bold text-white">{momentum.chance}</span>
                  <span className="font-mono text-sm font-black tabular-nums" style={{ color: onDark(offenseColors.accent) }}>
                    {momentum.value}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${momentum.value}%`,
                      background: `linear-gradient(90deg, ${offenseColors.secondary}, ${offenseColors.primary}, ${offenseColors.accent})`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  <span>{currentOuts} OUT{currentOuts === 1 ? "" : "S"}</span>
                  <span>{balls}-{strikes}</span>
                  <span>{currentTop ? awayShort : homeShort}</span>
                </div>
              </div>
            </div>

            <div className={`absolute right-4 top-4 hidden w-[340px] lg:w-[400px] pointer-events-none select-none flex-col gap-3 text-white md:flex origin-top-right ${rightPanelScale}`}>
              <div
                className={`overflow-hidden rounded-2xl bg-black/75 ${scoringSide ? "jbl-score-flash" : ""}`}
                style={scoreFlashStyle}
              >
                <div className="bg-white/10 px-5 py-2 text-center text-base font-black tracking-[0.22em] text-gray-300 uppercase">
                  {halfLabel(currentInning, currentTop)}
                </div>
                <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-white/10 px-3 py-3 sm:gap-3 sm:px-5">
                  <span className="min-w-0 flex flex-col" style={{ opacity: currentTop || !absLeft ? 1 : 0.45 }}><span className="truncate text-base font-black tracking-wide sm:text-base" style={{ color: onDark(awayColor) }}>{awayShort}</span>{currentTop && absLeft && <span className="text-[9px] font-black tracking-[0.2em] text-white/80">AT BAT</span>}{absLeft ? <AbsBar left={absLeft.away} bonus={absLeft.awayBonus} color={onDark(awayColor)} align="left" /> : currentTop && <span className="mt-1 h-0.5 w-full max-w-[84px]" style={{ background: onDark(awayColor) }} />}</span>
                  <span className="whitespace-nowrap font-mono text-5xl font-black leading-none text-white tabular-nums">
                    <AnimatedScore value={currentScore.away} color={onDark(awayColor)} active={scoringSide === "away"} label="away-hud-md" />
                    <span className="text-gray-500 mx-2 text-3xl">-</span>
                    <AnimatedScore value={currentScore.home} color={onDark(homeColor)} active={scoringSide === "home"} label="home-hud-md" />
                  </span>
                  <span className="min-w-0 flex flex-col" style={{ opacity: !currentTop || !absLeft ? 1 : 0.45 }}><span className="truncate text-right text-base font-black tracking-wide sm:text-base" style={{ color: onDark(homeColor) }}>{homeShort}</span>{!currentTop && absLeft && <span className="self-end text-[9px] font-black tracking-[0.2em] text-white/80">AT BAT</span>}{absLeft ? <AbsBar left={absLeft.home} bonus={absLeft.homeBonus} color={onDark(homeColor)} align="right" /> : !currentTop && <span className="mt-1 h-0.5 w-full max-w-[84px] ml-auto" style={{ background: onDark(homeColor) }} />}</span>
                </div>
                <div className="relative z-10 flex items-center gap-4 px-3 py-3 sm:gap-6 sm:px-5 sm:py-4">
                  <div className="grid grid-cols-3 grid-rows-2 gap-1.5 w-20 shrink-0">
                    <div /><div className="flex justify-center">
                      <span className={`inline-block h-6 w-6 rotate-45 rounded-[3px] border-2 border-amber-400 ${currentBases.second ? "bg-amber-400" : "bg-transparent"}`} />
                    </div><div />
                    <div className="flex justify-end">
                      <span className={`inline-block h-6 w-6 rotate-45 rounded-[3px] border-2 border-amber-400 ${currentBases.third ? "bg-amber-400" : "bg-transparent"}`} />
                    </div><div /><div className="flex justify-start">
                      <span className={`inline-block h-6 w-6 rotate-45 rounded-[3px] border-2 border-amber-400 ${currentBases.first ? "bg-amber-400" : "bg-transparent"}`} />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="flex items-center gap-2 text-base font-bold text-gray-400">B <CountDots n={balls}       max={3} activeColor="bg-green-400"  dotSize="h-3.5 w-3.5" inactiveColor="bg-gray-600" /></span>
                    <span className="flex items-center gap-2 text-base font-bold text-gray-400">S <CountDots n={strikes}     max={2} activeColor="bg-yellow-400" dotSize="h-3.5 w-3.5" inactiveColor="bg-gray-600" /></span>
                    <span className="flex items-center gap-2 text-base font-bold text-gray-400">O <CountDots n={currentOuts} max={2} activeColor="bg-red-500"    dotSize="h-3.5 w-3.5" inactiveColor="bg-gray-600" /></span>
                  </div>
                </div>
                {(pitcher || batter) && (
                  <div className="relative z-10 flex flex-col gap-2.5 border-t border-white/10 px-3 py-3 sm:px-5">
                    {pitcher && (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-bold uppercase tracking-widest text-gray-500 shrink-0">P</span>
                        <span className="text-base font-bold text-white truncate">{pitcher}</span>
                        {pitcherTag && <span className="shrink-0 text-xs font-bold text-amber-300">{pitcherTag}</span>}
                      </div>
                    )}
                    {batter && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold uppercase tracking-widest text-gray-500 shrink-0">B</span>
                          <span className="text-base font-bold text-white truncate">{batter}</span>
                          {batterTag && <span className="shrink-0 text-xs font-bold text-sky-300">{batterTag}</span>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {batterResults.length === 0
                            ? <span className="text-sm text-gray-600">-</span>
                            : batterResults.map((r, i) => <BatterResultChip key={i} result={r} />)
                          }
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl bg-black/75">
                <div className="flex items-center justify-between bg-white/10 px-4 py-2">
                  <span className="text-sm font-black uppercase tracking-[0.18em] text-gray-300">Pitch Mix</span>
                  <span className="text-sm font-black text-gray-500">{pitchMix.total} P</span>
                </div>
                <div className="space-y-2 px-4 py-3">
                  {pitchMix.mix.length === 0 ? (
                    <div className="py-2 text-center text-sm font-bold text-gray-600">No pitches yet</div>
                  ) : (
                    pitchMix.mix.map(item => (
                      <div key={item.type} className="grid grid-cols-[60px_1fr_44px] items-center gap-2">
                        <span className="text-sm font-black uppercase tracking-wide" style={{ color: pitchTone(item.type) }}>
                          {pitchTypeShort(item.type)}
                        </span>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${item.pct}%`, backgroundColor: pitchTone(item.type) }}
                          />
                        </div>
                        <span className="text-right font-mono text-sm font-bold text-gray-400 tabular-nums">{item.pct}%</span>
                      </div>
                    ))
                  )}
                  <div className="border-t border-white/10 pt-2">
                    <div className="mb-1 text-sm font-black uppercase tracking-[0.18em] text-gray-500">Out Pitch</div>
                    {pitchMix.outPitch ? (
                      <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-7 min-w-10 items-center justify-center rounded border px-2 text-sm font-black"
                            style={{
                              borderColor: `${pitchTone(pitchMix.outPitch.type)}99`,
                              color: pitchTone(pitchMix.outPitch.type),
                              backgroundColor: `${pitchTone(pitchMix.outPitch.type)}22`,
                            }}
                          >
                            {pitchTypeShort(pitchMix.outPitch.type)}
                          </span>
                          <span className="text-sm font-bold text-gray-300">
                            {pitchTypeLabel(pitchMix.outPitch.type)}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-black text-white tabular-nums">
                          {pitchMix.outPitch.outs} OUT{pitchMix.outPitch.outs === 1 ? "" : "S"}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-white/5 px-3 py-2 text-sm font-bold text-gray-600">
                        No outs yet
                      </div>
                    )}
                  </div>
                  <div className="border-t border-white/10 pt-2">
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm font-black uppercase tracking-[0.18em] text-gray-500">
                      <span>Last 10</span>
                      <span className="tracking-wider">Latest - Old</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pitchMix.recent.length === 0 ? (
                        <span className="text-sm font-bold text-gray-600">—</span>
                      ) : (
                        [...pitchMix.recent].reverse().map((type, i) => {
                          const isLatest = i === 0
                          return (
                            <span
                              key={`${type}-${i}`}
                              className={`inline-flex h-6 min-w-9 items-center justify-center rounded border px-1.5 text-sm font-black ${isLatest ? "ring-2 ring-white/70" : ""}`}
                              title={isLatest ? "Latest pitch" : undefined}
                              style={{ borderColor: `${pitchTone(type)}99`, color: pitchTone(type), backgroundColor: `${pitchTone(type)}22` }}
                            >
                              {pitchTypeShort(type)}
                            </span>
                          )
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl bg-black/75">
                <div className="flex items-center justify-between bg-white/10 px-4 py-2">
                  <span className="text-sm font-black uppercase tracking-[0.18em] text-gray-300">Pitching Staff</span>
                  <span className="max-w-[96px] truncate text-sm font-black" style={{ color: onDark(defenseColors.primary) }}>
                    {defendingTeamName.split(" ").slice(-1)[0]}
                  </span>
                </div>
                <div ref={staffRef} className="max-h-72 space-y-2 overflow-y-auto px-4 py-3">
                  {pitchingStaff.length === 0 ? (
                    <div className="py-2 text-center text-sm font-bold text-gray-600">No pitchers yet</div>
                  ) : (
                    pitchingStaff.map(member => (
                      <div
                        key={`${member.note}-${member.name}`}
                        data-current={member.current ? "true" : undefined}
                        className={`rounded-lg px-3 py-2 ${member.current ? "bg-white/10 ring-1 ring-white/20" : "bg-white/5"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-base font-bold text-white">{member.name}</span>
                              {dayForm.has(member.name) && (
                                <span
                                  className={`shrink-0 text-sm font-black ${formLevel(dayForm.get(member.name)!).dark}`}
                                  title={formLevel(dayForm.get(member.name)!).label}
                                >
                                  {formLevel(dayForm.get(member.name)!).arrow}
                                </span>
                              )}
                              {member.throwHand && (
                                <span className="shrink-0 rounded border border-white/15 px-1 py-0.5 text-[11px] font-black text-gray-300">
                                  {member.throwHand}HP
                                </span>
                              )}
                              {member.current && (
                                <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-black uppercase tracking-wider" style={{ color: onDark(defenseColors.primary) }}>
                                  Now
                                </span>
                              )}
                            </div>
                            <div className="truncate text-sm font-bold uppercase tracking-wider text-gray-500">
                              <span className={member.roleType === "Starter" ? "text-sky-400" : "text-amber-400"}>
                                {member.roleType}
                              </span>
                              {member.note !== member.roleType && <span> · {member.note}</span>}
                            </div>
                            {pitcherLines.has(member.name) && (
                              <div className="truncate text-xs font-bold normal-case tracking-normal text-gray-400">{pitcherLines.get(member.name)}</div>
                            )}
                          </div>
                          <div className="shrink-0 text-right font-mono text-base font-bold text-gray-400 tabular-nums">
                            <span className="text-white">{member.line.pitches}</span>P&nbsp;
                            <span className="text-red-400">{member.line.strikeouts}</span>K&nbsp;
                            <span>{member.line.runs}</span>R
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {game.managers && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="scoreboard score-band border-b-[3px] border-[#ce392d] px-4 py-2">
            <span className="display-type text-lg uppercase tracking-wide text-[#fff4db]">Managers</span>
          </div>
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            {([[game.away, awayColor, game.managers.away], [game.home, homeColor, game.managers.home]] as const).map(([team, color, manager]) => (
              <div key={team} className="min-w-0">
                <p className="display-type truncate text-lg tracking-wide" style={{ color }}>{team}</p>
                <p className="font-bold text-gray-900">{manager.name}
                  <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600">{manager.style}</span>
                </p>
                <p className="mt-1 text-sm text-gray-500">{manager.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {game.form && (
        <FormReport
          teams={[
            { name: game.away, color: awayColor, form: game.form.away },
            { name: game.home, color: homeColor, form: game.form.home },
          ]}
        />
      )}

      {/* Play-by-play log */}
      <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-2 border-b border-gray-100 display-type text-lg text-gray-500">
          Play by Play
        </div>
        <div ref={logRef} className="h-72 overflow-y-auto px-4 py-2 space-y-0.5 font-['Barlow_Condensed'] text-[15px] font-semibold tabular-nums">
          {log.length === 0 && (
            <div className="text-gray-300 py-4 text-center animate-pulse">Starting game...</div>
          )}
          {log.map((entry, i) => {
            if (entry.kind === "inning") {
              return (
                <div key={i} className="display-type pt-2 pb-0.5 text-sm tracking-widest text-gray-400">
                  ── {entry.label} ──
                </div>
              )
            }
            if (entry.kind === "pitch") {
              return (
                <div key={i} className="text-gray-400 pl-3">
                  · {entry.text}
                </div>
              )
            }
            if (entry.kind === "play") {
              return (
                <div key={i} className={`display-type pl-2 text-base ${entry.runs > 0 ? "text-green-700" : "text-gray-700"}`}>
                  {entry.emoji} {entry.text}
                </div>
              )
            }
            if (entry.kind === "announce") {
              return (
                <div key={i} className="display-type pl-2 text-base text-indigo-600">
                  {entry.emoji} {entry.text}
                </div>
              )
            }
            return null
          })}
        </div>
      </div>
    </div>
  )
}

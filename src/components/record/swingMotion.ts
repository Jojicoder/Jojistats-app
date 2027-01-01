import { pickDeparture, pickWalkingSpeed } from "./walkOff.ts"
import type { GameEvent, PlayEvent } from "../jbl/types"
import { CONTACT_AT } from "./batterSprite.ts"

export const PITCH_INTERVAL_MS = 1450

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))

export function pullsFoul(px: number, pz: number) {
  return (Math.round(Math.abs(px) * 100) + Math.round(Math.abs(pz) * 100)) % 2 === 0
}

type Target = { timingError?: number; px: number; pz: number; outcome: string; velo?: number }
type Swing = { detail: string; ev?: number; la?: number; sa?: number }

/** The same number for the same text on every machine: used to give each player his own habits. */
export const habitOf = (text: string) => hash(text)

function hash(text: string) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h ^ (h >>> 16)) >>> 0
}

// A player favours two gestures but can still use the entire repertoire.
export function batterReactions(name: string, pitch: Target, history: Target[], result: string) {
  const style = hash(name)
  const choice = hash([name, pitch.px, pitch.pz, pitch.velo, history.length, result].join("|"))
  const kind = choice % 4 < 2 ? (style + (choice % 2) * 3) % 8 : (choice >>> 4) % 8
  const fouls = history.filter(p => p.outcome === "foul").length
  return {
    walkingSpeed: pickWalkingSpeed(choice),
    departure: pickDeparture(choice, /swing/i.test(pitch.outcome)),
    strikeout: /strikes? out|strikeout/i.test(result) ? kind : -1,
    homer: /home run/i.test(result) ? kind % 4 : -1,
    gesture: kind % 3,
    effort: (0.65 + (style % 36) / 100) * (fouls ? 1 : 0.6),
  }
}

export type PitcherReaction = { scene: "plate" | "field"; kind: number; strength: number }

// Derive each choice from the game log, not mount order, RAF count or a
// global cache. Seeking to a play therefore remembers the same last gesture.
export function pitcherReactions(events: GameEvent[]) {
  const last = new Map<string, string>()
  const choices = new Map<PlayEvent, PitcherReaction>()
  events.forEach((play, index) => {
    if (play.type !== "play") return
    const key = play.isTop + "|" + play.pitcher
    const pick = (scene: PitcherReaction["scene"], variants: number[], strength = 1) => {
      const available = variants.filter(k => last.get(key) !== scene + k)
      const kind = available[hash([key, play.batter, play.inning, index].join("|")) % available.length]
      last.set(key, scene + kind)
      choices.set(play, { scene, kind, strength })
    }
    const outs = play.runnerAdvances.filter(a => a.result === "out").length
    const r = play.result.toLowerCase()
    if (/strikes? out|strikeout/.test(r)) pick("plate", play.outs >= 3 ? [0, 2, 3, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7])
    else if (r.includes("walk")) pick("plate", [8, 9, 10])
    else if (play.hit) {
      if (r.includes("home run")) pick("field", [0, 1, 2, 3])
      else if (outs >= 2 || play.outs >= 3) pick("field", [6, 7, 8], outs >= 2 ? 1 : 0.8)
      else if (r.includes("triple")) pick("field", [1, 3, 5], 0.95)
      else if (r.includes("double")) pick("field", [0, 3, 4], 0.8)
      else if (/single|beats out/.test(r)) pick("field", [0, 4, 5], 0.52)
    }
  })
  return choices
}

// Times are in normal-speed milliseconds relative to the ball crossing the plate.
export function swingMotion(dot: Target | null, swing: Swing | null, load: number, ms: number, recoveryMs = 540, strikeout = -1, reaction?: ReturnType<typeof batterReactions>, waggle?: { kind: number; clock: number }) {
  // Before the first pitch the clock can arrive as NaN or infinite; treat that as "well before the pitch"
  // so every pose term stays a finite number.
  if (!Number.isFinite(ms)) ms = -1000
  const { px = 0, pz = 2.5 } = dot ?? {}
  const miss = swing?.detail === "MISS"
  const foul = swing?.detail === "FOUL"
  const live = !!swing && !miss && !foul
  const power = clamp(((swing?.ev ?? 86) - 55) / 50)
  const launch = Math.max(-1, Math.min(1, ((swing?.la ?? 12) - 10) / 32))
  // Spray is a visual cue for bat timing, not a recorded swing timestamp.
  const timing = foul ? (pullsFoul(px, pz) ? 1 : -1)
    : miss ? ((dot?.velo ?? 90) < 88 ? 1 : -1)
    : Math.max(-1, Math.min(1, (swing?.sa ?? 0) / 35))
  // A take plants the front foot but never enters the swing keyframes.
  const take = !!dot && !swing
  const recover = Math.max(200, Math.min(540, recoveryMs))
  const plant = take ? smooth((ms + 200) / 185) : 0
  // A batter who has struck out does not set up again: he stays where the swing or take left him.
  const struckOut = strikeout >= 0 && !live && !foul
  const takeReset = struckOut ? 0 : smooth((ms - 65) / (recover - 65))
  const hold = plant * (1 - takeReset)
  // In the batter's frame +px is inside for either hand. Use the same
  // boundaries as the plate camera, including the top and bottom corners.
  const edge = Math.max(Math.abs(px) - 0.83, Math.abs(pz - 2.5) - 1)
  const close = take ? 1 - smooth((Math.abs(edge) - 0.035) / 0.17) : 0
  const high = smooth((pz - 2.55) / 0.9)
  const low = 1 - smooth((pz - 1.55) / 0.72)
  const inside = take ? smooth((px - 0.82) / (0.88 - 0.32 * high)) * smooth((pz - 0.35) / 0.8) : 0
  // Pull away before arrival, stay clear until the catch, then settle back.
  const lead = 135 + 45 * inside + clamp((95 - (dot?.velo ?? 90)) / 25) * 40
  const escapePhase = smooth((ms + lead) / lead) * (1 - smooth((ms - 95) / (recover - 95)))
  const dodge = inside * escapePhase
  const stepBack = dodge * smooth((px - 1.48) / 0.44)
  const stepLift = 4 * stepBack * (1 - escapePhase)
  const duck = dodge * high
  const retreat = dodge * low
  const followBall = close * smooth((ms + 135) / 150) * (1 - smooth((ms - 75) / (recover - 75)))
  const check = followBall * smooth((-px - 0.57) / 0.23) * (1 - smooth((ms + 10) / 150))
  const settle = take ? smooth((ms - 30) / 135) * (1 - smooth((ms - 165) / (recover - 165))) : 0
  const pitchHeight = Math.max(-1, Math.min(1, (pz - 2.5) / 1.5))
  const before = 145 + timing * 26
  const finish = miss ? 1 : foul ? 0.72 : 0.62 + power * 0.38
  // Ease away from impact so the first 30 fps frame after arrival still
  // shows the barrel at the ball, even between virtual clock ticks.
  // Only misses may cross the plate early or late. Contact stays on the ball.
  const swingMs = ms - (miss ? Math.max(-45, Math.min(45, (dot?.timingError ?? 0) * 240)) : 0)
  const elapsed = clamp(swingMs / (135 + finish * 50))
  const follow = swing ? elapsed * elapsed * (2 - elapsed) : 0
  const t = swing
    ? swingMs < 0 ? load + (CONTACT_AT - load) * clamp(1 + swingMs / before)
      : CONTACT_AT + (1 - CONTACT_AT) * follow
    : load
  // Keep the eyes at contact briefly. A driven fly earns a longer look,
  // while a grounder calls for an immediate first step.
  const air = smooth(((swing?.la ?? 12) - 4) / 25)
  const admire = air * (0.45 + 0.55 * power)
  const homer = live ? reaction?.homer ?? -1 : -1
  // Fit the celebration before the field camera cuts in, even on a slow pitch.
  const beat = Math.min(1, recover / 380)
  const lowerAt = homer >= 0 ? [132, 315, 138, 205][homer] * beat : 140 + 24 * power + 116 * admire
  const firstStep = homer >= 0 ? [298, 390, 335, 288][homer] * beat : lowerAt + 68
  const run = live ? smooth((ms - firstStep) / 235) : 0
  // Let the shoulders unwind before the head turns back from the foul.
  const recovery = smooth((ms - 175) / (recover - 175))
  const track = live ? smooth((ms - 35) / 130) * (1 - smooth(run))
    : foul ? smooth((ms - 60) / 160) * (1 - smooth((ms - recover * 0.52) / (recover * 0.48))) : 0
  const shoulders = track * smooth((ms - 100) / 120) * (foul ? 0.32 * (1 - recovery) : 1 - run)
  const accent = smooth((ms - 85) / 100) * (1 - smooth((ms - 185) / Math.max(65, recover - 185)))
  const gesture = reaction?.gesture ?? 0
  const glance = take && strikeout < 0 && (dot.outcome === "ball" || dot.outcome === "called strike")
    ? accent * close * (1 - inside) * (0.45 + 0.55 * (reaction?.effort ?? 0)) : 0
  const grit = foul ? Math.sin(recovery * Math.PI) * (reaction?.effort ?? 0) : 0
  const celebrate = homer < 0 ? 0 : smooth((ms - 128 * beat) / (128 * beat)) * (1 - run)
  const sulk = strikeout >= 0 && !live && !foul ? smooth((ms - 230) / 260) * (1 - smooth((ms - 1700) / 300)) : 0
  return {
    homer, celebrate, glance, gesture, grit,
    waggleKind: waggle?.kind ?? 0, waggleClock: waggle?.clock ?? 0,
    sulk, sulkKind: strikeout, sulkMs: ms,
    t, take, plant, hold, settle, check, timing, finish, launch, miss, foul, follow, dodge, duck, retreat, stepBack, stepLift, followBall, pitchHeight,
    reset: live || struckOut ? 0 : foul ? recovery : miss ? smooth((ms - 340) / 280) : takeReset,
    track, shoulders, run,
    elevation: foul ? 0.58 : 1.45 * air - 0.45,
    drop: live ? clamp((ms - lowerAt) / (homer >= 0 ? 218 * beat : 230)) : 0,
  }
}

export type SwingMotion = ReturnType<typeof swingMotion>

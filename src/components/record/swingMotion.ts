import { CONTACT_AT } from "./batterSprite.ts"

export const PITCH_INTERVAL_MS = 1450

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))

export function pullsFoul(px: number, pz: number) {
  return (Math.round(Math.abs(px) * 100) + Math.round(Math.abs(pz) * 100)) % 2 === 0
}

type Target = { px: number; pz: number; outcome: string; velo?: number }
type Swing = { detail: string; ev?: number; la?: number; sa?: number }

// Times are in normal-speed milliseconds relative to the ball crossing the plate.
export function swingMotion(dot: Target | null, swing: Swing | null, load: number, ms: number, recoveryMs = 540) {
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
  const takeReset = smooth((ms - 65) / (recover - 65))
  const hold = plant * (1 - takeReset)
  const dodge = hold * smooth((px - 0.86) / 0.65) * smooth((pz - 1.15) / 1.45)
  const check = take && dot.outcome === "ball" && px < -0.83 && px > -1.06 && pz > 1.5 && pz < 3.5
    ? smooth((ms + 125) / 145) * (1 - smooth((ms - 20) / 155)) : 0
  const settle = take ? smooth((ms - 30) / 135) * (1 - smooth((ms - 165) / (recover - 165))) : 0
  const pitchHeight = Math.max(-1, Math.min(1, (pz - 2.5) / 1.5))
  const before = 145 + timing * 26
  const finish = miss ? 1 : foul ? 0.72 : 0.62 + power * 0.38
  // Ease away from impact so the first 30 fps frame after arrival still
  // shows the barrel at the ball, even between virtual clock ticks.
  const elapsed = clamp(ms / (135 + finish * 50))
  const follow = swing ? elapsed * elapsed * (2 - elapsed) : 0
  const t = swing
    ? ms < 0 ? load + (CONTACT_AT - load) * clamp(1 + ms / before)
      : CONTACT_AT + (1 - CONTACT_AT) * follow
    : load
  // Keep the eyes at contact briefly. A driven fly earns a longer look,
  // while a grounder calls for an immediate first step.
  const air = smooth(((swing?.la ?? 12) - 4) / 25)
  const admire = air * (0.45 + 0.55 * power)
  const lowerAt = 140 + 24 * power + 116 * admire
  const firstStep = lowerAt + 68
  const run = live ? smooth((ms - firstStep) / 235) : 0
  // Let the shoulders unwind before the head turns back from the foul.
  const recovery = smooth((ms - 175) / (recover - 175))
  const track = live ? smooth((ms - 35) / 130) * (1 - smooth(run))
    : foul ? smooth((ms - 60) / 160) * (1 - smooth((ms - recover * 0.52) / (recover * 0.48))) : 0
  const shoulders = track * smooth((ms - 100) / 120) * (foul ? 0.32 * (1 - recovery) : 1 - run)
  return {
    t, take, plant, hold, settle, check, timing, finish, launch, miss, foul, follow, dodge, pitchHeight,
    reset: live ? 0 : foul ? recovery : miss ? smooth((ms - 340) / 280) : takeReset,
    track, shoulders, run,
    elevation: foul ? 0.58 : 1.45 * air - 0.45,
    drop: live ? clamp((ms - lowerAt) / 230) : 0,
  }
}

export type SwingMotion = ReturnType<typeof swingMotion>

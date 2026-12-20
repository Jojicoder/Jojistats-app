import { CONTACT_AT } from "./batterSprite.ts"

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))

export function pullsFoul(px: number, pz: number) {
  return (Math.round(Math.abs(px) * 100) + Math.round(Math.abs(pz) * 100)) % 2 === 0
}

type Target = { px: number; pz: number; outcome: string; velo?: number }
type Swing = { detail: string; ev?: number; la?: number; sa?: number }

// Times are in normal-speed milliseconds relative to the ball crossing the plate.
export function swingMotion(dot: Target | null, swing: Swing | null, load: number, ms: number) {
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
  const dodge = !swing ? smooth((px - 0.7) / 0.52) * smooth((pz - 1.3) / 1.4) : 0
  const react = smooth((ms + 185) / 205) * (1 - smooth((ms - 90) / 300))
  // A checked take on a borderline outside ball keeps the recorded call and catch.
  const check = !swing && dot?.outcome === "ball" && px < -0.83 && px > -1.06 && pz > 1.5 && pz < 3.5
  // A pitch taken: the eyes follow it in, the body sinks and stays still as it reaches the mitt, then the
  // shoulders let go when the call comes. Calls on strikes show most; balls only a little.
  const taken = !swing ? (dot?.outcome === "ball" ? 0.45 : 1) * (1 - dodge) * (1 - (check ? 1 : 0)) : 0
  const hold = taken * smooth((ms + 170) / 170) * (1 - smooth((ms - 140) / 200))
  const settle = taken * smooth((ms - 60) / 180) * (1 - smooth((ms - 420) / 360))
  const before = 145 + timing * 26
  const finish = miss ? 1 : foul ? 0.72 : 0.62 + power * 0.38
  // Ease away from impact so the first 30 fps frame after arrival still
  // shows the barrel at the ball, even between virtual clock ticks.
  const elapsed = clamp(ms / (135 + finish * 50))
  const follow = elapsed * elapsed * (2 - elapsed)
  const t = swing
    ? ms < 0 ? load + (CONTACT_AT - load) * clamp(1 + ms / before)
      : CONTACT_AT + (1 - CONTACT_AT) * follow
    : load + (check ? 0.21 * react : 0)
  const firstStep = 145 + 45 * power + Math.max(0, launch) * 55
  return {
    t, hold, settle, check: check ? react : 0, timing, finish, launch, miss, follow, react: swing ? 0 : react, dodge: dodge * react,
    reset: live ? 0 : smooth((ms - (swing ? 340 : 90)) / 280),
    run: live ? smooth((ms - firstStep) / 235) : 0,
    drop: live ? clamp((ms - Math.max(130, firstStep - 60)) / 230) : 0,
  }
}

export type SwingMotion = ReturnType<typeof swingMotion>

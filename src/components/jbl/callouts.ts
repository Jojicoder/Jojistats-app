import type { GameEvent, PlayEvent, PitchEvent } from "./types"

export type Callout = { text: string; tone: "big" | "good" | "bad" | "plain"; sub?: string }

const RUNS = ["", "", "Two-run", "Three-run"]

/** The score going into a play, from the last event before it that carries one. */
function scoreBefore(events: GameEvent[], index: number) {
  for (let i = index - 1; i >= 0; i--) {
    const event = events[i]
    if ("score" in event && event.score) return event.score
  }
  return { away: 0, home: 0 }
}

/** How the last two pitches of a strikeout worked together, when there is something to say. */
export function strikeoutSetup(events: GameEvent[], index: number): string | null {
  const play = events[index]
  if (!play || play.type !== "play") return null
  const pitches: PitchEvent[] = []
  for (let i = index - 1; i >= 0 && pitches.length < 2; i--) {
    const e = events[i]
    if (e.type !== "pitch" || e.batter !== play.batter) break
    pitches.push(e)
  }
  const [finish, before] = pitches
  if (!before || finish.pz === undefined || before.pz === undefined) return null
  const last = finish.pitchType.toLowerCase()
  const first = before.pitchType.toLowerCase()
  if (first === last) return `Doubled up on the ${last}`
  if (before.pz > 3) return `Showed the ${first} up high, then the ${last}`
  if (before.pz < 2 && finish.pz > 3) return `Went low with the ${first}, then climbed with the ${last}`
  // Catcher coordinates: a negative x is inside to a right-handed batter.
  const inside = (before.px ?? 0) * (before.batHand === "L" ? -1 : 1) < -0.55
  if (inside) return `Crowded him with the ${first}, then the ${last}`
  if ((before.velo ?? 0) - (finish.velo ?? 0) >= 8) return `Hard ${first}, then the slow ${last}`
  if ((finish.velo ?? 0) - (before.velo ?? 0) >= 8) return `Slow ${first}, then the ${last} by him`
  return null
}

/**
 * A short line for the result of a plate appearance, or null when it was routine. Built only from the
 * events up to and including the play, so it never gives away what comes later.
 */
export function playCaption(events: GameEvent[], index: number, finalInning = 9): Callout | null {
  const play = events[index]
  if (!play || play.type !== "play") return null
  const result = play.result
  // The exporter lists the runners who scored; older data had a count.
  const scored: unknown = play.runsScored
  const runs = Array.isArray(scored) ? scored.length : Number(scored) || 0
  const before = scoreBefore(events, index)
  const battingAway = play.isTop
  const mine = (score: { away: number; home: number }) => (battingAway ? score.away : score.home)
  const theirs = (score: { away: number; home: number }) => (battingAway ? score.home : score.away)
  const diffBefore = mine(before) - theirs(before)
  const diffAfter = mine(play.score) - theirs(play.score)
  const goAhead = diffBefore <= 0 && diffAfter > 0
  const tied = diffBefore < 0 && diffAfter === 0
  // The batting team wins it in the bottom of the last inning or later
  const walkOff = !battingAway && play.inning >= finalInning && diffBefore <= 0 && diffAfter > 0
    && !events.slice(index + 1).some(e => e.type === "pitch" || e.type === "play")

  // Pitches in this plate appearance, and how the last one was taken
  let pitches = 0
  let last: PitchEvent | undefined
  for (let i = index - 1; i >= 0; i--) {
    const e = events[i]
    if (e.type !== "pitch" || e.batter !== play.batter) break
    pitches++
    last ??= e
  }

  const rbiWord = (hit: string) => (runs >= 2 ? `${RUNS[Math.min(runs, 3)]} ${hit}` : runs === 1 ? `RBI ${hit}` : hit)
  const lead = walkOff ? "Walk-off " : goAhead ? "Go-ahead " : tied ? "Game-tying " : ""

  if (result === "hits a home run") {
    const text = runs >= 4 ? "Grand slam" : runs === 3 ? "Three-run homer" : runs === 2 ? "Two-run homer" : "Solo home run"
    return { text: lead ? `${lead}${text.toLowerCase()}` : text, tone: "big" }
  }
  if (/hits a (single|double|triple)|beats out a bunt single/.test(result)) {
    const hit = result.includes("triple") ? "triple" : result.includes("double") ? "double" : "single"
    if (runs > 0 || walkOff) return { text: lead ? `${lead}${hit}` : rbiWord(hit), tone: runs >= 2 || lead ? "big" : "good" }
    return null
  }
  if (result === "strikes out") {
    const looking = !!last?.swing && !last.swing.offered
    const sub = strikeoutSetup(events, index) ?? undefined
    if (pitches === 3) return { text: "Three-pitch strikeout", tone: "good", sub }
    if (pitches >= 9) return { text: `${pitches}-pitch battle ends in a strikeout`, tone: "good", sub }
    return { text: looking ? "Rung up looking" : "Strikes out swinging", tone: "plain", sub }
  }
  if (result === "walks" || result === "walks intentionally") {
    if (runs > 0) return { text: "Bases-loaded walk forces in a run", tone: "good" }
    if (pitches >= 9) return { text: `${pitches}-pitch walk`, tone: "plain" }
    return null
  }
  if (result === "is hit by a pitch" && runs > 0) return { text: "Hit by a pitch forces in a run", tone: "good" }
  if (result === "reaches on error") return { text: runs > 0 ? "Error lets a run score" : "Reaches on an error", tone: "bad" }
  if (result === "executes the squeeze") return { text: "Squeeze play scores", tone: "good" }
  const outs = play.runnerAdvances.filter(a => a.result === "out").length
  if (outs >= 3) return { text: "Triple play", tone: "big" }
  if (outs === 2) return { text: "Double play", tone: "good" }
  if (runs > 0 && (result === "flies out" || result === "lays down a sacrifice bunt")) {
    return { text: result === "flies out" ? "Sacrifice fly scores a run" : "Sacrifice bunt scores a run", tone: "good" }
  }
  if (runs > 0 && (goAhead || tied)) return { text: `${lead}run scores`, tone: "good" }
  return null
}

export type { PlayEvent }

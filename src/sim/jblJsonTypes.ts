import type { FencePost } from "../components/record/ballparks.ts"
export type JblBase = "home" | "first" | "second" | "third"
export type JblRunnerResult = "safe" | "out" | "scored" | "held"
export type JblHalf = "top" | "bottom"

export type JblBases = {
  first: string | null
  second: string | null
  third: string | null
}

export type JblPitchEvent = {
  type: "pitch"
  inning: number
  half: JblHalf
  pitcher: string
  catcher?: string
  batter: string
  pitchType: string
  outcome: string
  ballsBefore: number
  strikesBefore: number
  outsBefore: number
  ballsAfter: number
  strikesAfter: number
  outsAfter: number
  basesBefore: JblBases
  basesAfter: JblBases
  scoreBefore: { away: number; home: number }
  scoreAfter: { away: number; home: number }
  velo?: number
  px?: number
  pz?: number
  flight?: import("./pitchFlight").PitchFlight
  swing?: { offered: boolean; timingError?: number }
  mx?: number
  mz?: number
  batHand?: "L" | "R"
  pitchHand?: "L" | "R"
  challenge?: { by: "batter" | "pitcher" | "catcher"; call: "ball" | "strike"; overturned: boolean; left: number }
}

export type JblRunnerAdvance = {
  runner: string
  from: JblBase
  to: JblBase
  result: JblRunnerResult
  rbi?: boolean
}

export type JblPlayEvent = {
  type: "play"
  inning: number
  half: JblHalf
  batter: string
  pitcher: string
  result: string
  outsBefore: number
  outsAfter: number
  basesBefore: JblBases
  basesAfter: JblBases
  scoreBefore: { away: number; home: number }
  scoreAfter: { away: number; home: number }
  runsScored: string[]
  rbi: number
  fielder?: string
  fielderId?: number
  fieldersInvolved?: string[]
  throwTo?: JblBase | "pitcher" | "catcher"
  // A scored wild throw (games exported from 2027)
  throwError?: { by: string; to: "third" | "home"; extraBase: boolean }
  outRunners?: string[]
  runnerAdvances: JblRunnerAdvance[]
  hit?: {
    ev: number
    la: number
    sa: number
    landing?: { x: number; y: number }
    traj: [number, number, number][]
  }
}

export type JblStolenBaseEvent = {
  type: "stolen_base"
  inning: number
  half: JblHalf
  runner: string
  base: "second" | "third" | "home"
  success: boolean
  score: { away: number; home: number }
  bases: JblBases
  outs: number
}

export type JblPickoffEvent = {
  type: "pickoff"
  inning: number
  half: JblHalf
  runner: string
  base: "first" | "second" | "third"
  out: boolean
  score: { away: number; home: number }
  bases: JblBases
  outs: number
}

export type JblAdvanceEvent = Omit<JblStolenBaseEvent, "type" | "success"> & {
  type: "wild_pitch" | "passed_ball" | "balk"
}

export type JblGameEvent =
  | JblAdvanceEvent
  | { type: "half_inning"; bases?: JblBases; inning: number; half: JblHalf; score: { away: number; home: number } }
  | JblPitchEvent
  | JblPlayEvent
  | JblStolenBaseEvent
  | JblPickoffEvent
  | {
      type: "substitution"
      inning: number
      half: JblHalf
      team: string
      subType: "pitching" | "batting" | "defensive" | "running"
      bases?: JblBases
      outs?: number
      score?: { away: number; home: number }
      playerOut: string
      playerIn: string
      position?: string
    }

export type JblPlayerBoxScore = {
  name: string
  team: string
  age: number
  jerseyNumber?: number
  position?: string
  hbp?: number
  sf?: number
  sh?: number
  sb?: number
  ab: number
  r: number
  h: number
  rbi: number
  bb: number
  so: number
  hr: number
  runs: number
}

export type JblPitcherBoxScore = {
  name: string
  team: string
  age?: number
  jerseyNumber?: number
  gamesStarted?: number
  role?: "SP" | "LR" | "MR" | "SU" | "CL"
  outsRecorded?: number
  ip: number
  h: number
  r: number
  er: number
  bb: number
  so: number
  hr: number
  pitches: number
  wins: number
  losses: number
  saves: number
}

// Who was available at first pitch; form is percent above (+) or below (-) normal.
export type JblFormEntry = { name: string; form: number }
export type JblTeamForm = {
  lineup: JblFormEntry[]
  bench: JblFormEntry[]
  pitchers: JblFormEntry[] // starter first
}

// How each player who appeared looks (2027+). pitch: [arm, tempo, kick, stride];
// bat: [stance, crouch, hands, kick, swing, height, bulk]. See PlayerStyle.h in the engine.
export type JblStyles = Record<string, { pitch?: number[]; bat?: number[] }>

// What a player is like at the plate or on the mound. Only the named tendencies are shown.
export type JblTraits = Record<string, { bat?: { approach?: string }; pitch?: { plan?: string; putaway?: string } }>

export type JblManager = { name: string; style: string; note: string }

export type JblGameJson = {
  rainShortened?: boolean
  /** Players on the injured list that day, both teams. */
  injuredList?: string[]
  schemaVersion: 1
  gameId: string
  season: number
  date: string
  venue: string
  fence?: FencePost[]
  away: string
  home: string
  finalScore: { away: number; home: number }
  lineScore: { away: number[]; home: number[] }
  awayLineup: string[]
  homeLineup: string[]
  awayDefense?: Record<string, string>
  homeDefense?: Record<string, string>
  form?: { away: JblTeamForm; home: JblTeamForm } // 2027+
  styles?: JblStyles // 2027+
  traits?: JblTraits // 2027+
  managers?: { away: JblManager; home: JblManager } // 2027+
  winPitcher?: string | null
  lossPitcher?: string | null
  savePitcher?: string | null
  boxScore: {
    batters: JblPlayerBoxScore[]
    pitchers: JblPitcherBoxScore[]
  }
  events: JblGameEvent[]
}

export type JblSeasonJson = {
  schemaVersion: 1
  season: number
  league: "JBL"
  generatedAt: string
  teams: Array<{
    name: string
    division: string
    color?: { primary: string; secondary: string; accent: string }
    wins: number
    losses: number
    pct: number
    rs: number
    ra: number
    rsPerGame: number
    raPerGame: number
  }>
  players: Array<{
    name: string
    team: string
    age: number
    position?: string
  }>
  battingLeaders: unknown[]
  pitchingLeaders: unknown[]
  schedule: Array<{
    gameId: string
    date: string
    away: string
    home: string
    venue: string
    status: "scheduled" | "final"
    finalScore?: { away: number; home: number }
    gameFile: string
    winPitcher?: string | null
    lossPitcher?: string | null
    savePitcher?: string | null
  }>
}

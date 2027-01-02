import type { FencePost } from "./ballparks.ts"
import { ERROR_MS, FIELDER_SPOTS, airDuration, isGrounder, pathLengthFt, planPlay, rollDuration, type Point } from "./fieldPlay.ts"

export type BaseName = "home" | "first" | "second" | "third"
export type RunnerAdvance = {
  runner: string
  from: BaseName
  to: BaseName
  result: "safe" | "out" | "scored" | "held"
}

export type Fielder = {
  code: string
  start: Point
  target: Point
  active: boolean
  catchAt?: number
  throwAt?: number
  face?: number
  base?: BaseName
  tagAt?: number
}

const order: BaseName[] = ["home", "first", "second", "third"]
export const bags = {
  home: { x: 0, y: 0 }, first: { x: 63.6, y: 63.6 },
  second: { x: 0, y: 127.3 }, third: { x: -63.6, y: 63.6 },
}
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const along = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

// Round the turn through the bag, with the same tangent coming in and going out.
function route(from: BaseName, to: BaseName) {
  const start = order.indexOf(from)
  const end = to === "home" ? 4 : order.indexOf(to)
  const path: Point[] = [bags[from]]
  for (let i = start + 1; i < end; i++) {
    const bag = bags[order[i]]
    const before = bags[order[i - 1]]
    const after = bags[order[(i + 1) % 4]]
    const turn = along(before, after, 0.5)
    const arc = (t: number) => ({
      x: bag.x + (after.x - before.x) * t * 0.18 + (turn.x - bag.x) * t * t * 0.18,
      y: bag.y + (after.y - before.y) * t * 0.18 + (turn.y - bag.y) * t * t * 0.18,
    })
    for (let j = -5; j <= 5; j++) path.push(arc(j / 5))
  }
  if (end > start) path.push(bags[to])
  const lens = [0]
  for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + gap(path[i - 1], path[i]))
  return { path, lens, totalDist: lens[lens.length - 1], steps: end - start }
}

type Throw = {
  thrower: Fielder; receiver: Fielder; startMs: number; durMs: number
  base: BaseName; endsLeg: boolean; out: boolean; callAt: number
  // The throw gets by the man at the bag: where it ends up, and who runs it down
  wild?: { to: Point; backup: Fielder; gatherAt: number }
}

// `by` is the position that made it; anyone but the man who fielded the ball relayed it
export type WildThrow = { to: BaseName; by?: string; extraBase: boolean }
const WILD_GATHER_MS = 900

// One clock in normal-speed milliseconds. Throw offsets are relative to possession.
// Arrival order comes from the scorebook, including an out stretching a hit.
export function fieldTimeline(raw: Point[], result: string, launchAngle: number, exitVelo: number,
  advances: RunnerAdvance[], fielderCode?: string, venue?: string, fence?: FencePost[], wild?: WildThrow) {
  // The scorebook only says "error". On a grounder to the infield, call it a bad throw to first
  // when the batter got to second on it, and for some of those where he stopped at first.
  const end = raw[raw.length - 1]
  // (not when a runner was thrown out on the play: that throw is the one to draw)
  const overthrown = /error/i.test(result) && !advances.some(a => a.result === "out") && (advances.some(a => a.from === "home" && a.to === "second")
    || Math.abs(Math.round(end.x * 3 + end.y * 5)) % 5 < 2)
  const plan = planPlay(raw, result, fielderCode, venue, fence, overthrown)
  const caught = plan.kind === "caught"
  const homer = plan.kind === "homer"
  const grounder = isGrounder(result, launchAngle)
  // If the scorebook assigns a gap hit to the center fielder, show the
  // outfield shaded that way from the start, not sprinting through a teammate.
  const touch = plan.error?.at ?? plan.fielderTo
  const center = FIELDER_SPOTS.CF
  const run = gap(center, touch)
  const corner = touch.x < 0 ? FIELDER_SPOTS.LF : FIELDER_SPOTS.RF
  const shade = plan.fielder === "CF" && !caught && !homer
    ? Math.min(70, Math.max(0, run - 85), Math.max(0, run - gap(corner, touch) - 18)) : 0
  const centerStart = shade ? along(center, touch, shade / run) : center
  const airMs = airDuration(grounder, pathLengthFt(plan.air), plan.catchRunFt)
  // A carom is slow enough to be seen coming off the wall
  const rollMs = Math.max(plan.wallHeightFt == null ? 0 : 800, rollDuration(plan.rollFt, exitVelo))
  // On an error the ball is first touched here, and held only some time later
  const touchMs = airMs + rollMs
  const flightMs = touchMs + (plan.error ? ERROR_MS[plan.error.kind] : 0)
  const fielders: Fielder[] = Object.entries(FIELDER_SPOTS).map(([code, spot]) => {
    const start = code === "CF" ? centerStart : shade && (code === "LF" || code === "RF")
      ? { x: spot.x + centerStart.x * 0.35, y: spot.y - Math.sign(spot.x) * centerStart.x * 0.35 }
      : spot
    const active = code === plan.fielder
    const backup = code === "P" ? bags.first : code === "C" ? bags.home : plan.fielderTo
    const target = active ? plan.fielderTo : along(start, backup, code.length === 1 ? 0.28 : 0.19)
    return { code, start, target, active, catchAt: active && !homer ? flightMs : undefined }
  })
  const primary = fielders.find(f => f.active)!
  const runs = advances.filter(a => a.from !== "home" || (!caught && a.to !== "home"))
  if (!caught && !runs.some(a => a.from === "home")) {
    const to = homer ? "home" : /triple/i.test(result) ? "third" : /double/i.test(result) ? "second" : "first"
    const out = plan.kind === "ground" && !/error|choice/i.test(result)
    runs.push({ runner: "", from: "home", to, result: out ? "out" : "safe" })
  }
  const targets = runs.filter(a => a.result === "out")
  if (caught && !targets.length) {
    const tagUp = runs.filter(a => a.to !== a.from && a.result !== "held")
      .sort((a, b) => order.indexOf(b.from) - order.indexOf(a.from))[0]
    if (tagUp) targets.push(tagUp)
  }
  if (plan.overthrow) wild = { to: "first", by: plan.fielder,
    extraBase: runs.some(a => a.from === "home" && a.to !== "first") }
  // A wild throw is drawn even though nobody was put out on it
  if (wild && !targets.some(a => a.to === wild.to)) {
    const end = (base: BaseName) => base === "home" ? 4 : order.indexOf(base)
    const chased = runs.filter(a => (a.from !== "home" || wild!.to === "first") && end(a.to) >= end(wild!.to))
      .sort((a, b) => order.indexOf(a.from) - order.indexOf(b.from))[0]
    if (chased) targets.splice(0, targets.length, { ...chased, to: wild.to, result: "safe" })
  }
  // On a hit to the outfield the ball comes back through a relay man, even when there is no
  // play to make on anyone.
  const relay = plan.kind === "hit" && !targets.length && /single|double|triple/i.test(result)
    && ["LF", "CF", "RF"].includes(primary.code)
  if (relay) {
    const batter = runs.find(a => a.from === "home")
    // After a single the throw goes to second, ahead of the man who stopped at first.
    if (batter) targets.push(batter.to === "first" ? { ...batter, to: "second" } : batter)
  }
  const throwSegments: Throw[] = []
  let cursor = plan.kind === "hit" ? 480 : caught ? 350 : 190
  let thrower = primary
  for (const advance of targets) {
    const base = advance.to
    const bag = bags[base]
    const out = advance.result === "out"
    const tag = base === "home" || (base === "third" && advance.from !== "second") || caught
    // The middle infielder on the ball's side goes out to meet the throw.
    const cutoff = relay ? (thrower.target.x < 0 ? "SS" : "2B") : ""
    // Who made the wild throw decides whether it came straight from the fielder
    const past = wild?.to === base
    const relayer = past && wild?.by !== primary.code ? wild?.by : undefined
    const hops = relay || relayer ? [along(bag, thrower.target, 0.45), bag]
      : past ? [bag]
      : gap(thrower.target, bag) > 180 ? [along(thrower.target, bag, 0.6), bag] : [bag]
    for (const to of hops) {
      const endsLeg = to === bag
      const role = endsLeg ? { first: "1B", second: thrower.code === "SS" ? "2B" : "SS", third: "3B", home: "C" }[base] : relayer ?? cutoff
      const available = fielders.filter(f => f.catchAt == null)
      const receiver = available.find(f => f.code === role)
        ?? available.reduce((a, b) => gap(a.start, to) < gap(b.start, to) ? a : b)
      const face = Math.sign(thrower.target.x - to.x) || (base === "first" ? -1 : 1)
      receiver.face = face
      receiver.target = { x: to.x - face * (endsLeg ? 8 : 0), y: to.y + (endsLeg ? 2 : 0) }
      if (endsLeg) receiver.base = base
      thrower.face = -face
      thrower.throwAt = flightMs + cursor
      const durMs = Math.max(270, gap(thrower.target, receiver.target) / 0.15)
      receiver.catchAt = thrower.throwAt + durMs
      if (endsLeg && past) {
        // On past the bag, wide of it, with the pitcher or whoever is nearest backing up
        const length = gap(thrower.target, bag) || 1
        const u = { x: (bag.x - thrower.target.x) / length, y: (bag.y - thrower.target.y) / length }
        // At the plate it skips to the third-base side, away from the umpire
        const side = base === "home" ? -1 : 1
        // Not far behind the plate, where the scoreboard strip would hide it
        const far = base === "home" ? 6 : 20
        // Past first it runs into foul ground, short of where the umpire stands
        const loose = base === "first" ? { x: bag.x + 16, y: bag.y - 22 }
          : { x: bag.x + u.x * far - u.y * 30 * side, y: bag.y + u.y * far + u.x * 30 * side }
        const free = available.filter(f => f !== receiver && f !== thrower && f !== primary)
        // A loose throw just behind first is too close to the plate for
        // the right fielder to get there. Use the nearest free defender.
        const nearest = free.reduce((a, b) => gap(a.start, loose) < gap(b.start, loose) ? a : b)
        const backup = base === "first" ? nearest : free.find(f => f.code === "P") ?? nearest
        const gatherAt = receiver.catchAt + Math.max(WILD_GATHER_MS, gap(backup.start, loose) * 15)
        backup.target = loose
        backup.catchAt = gatherAt
        backup.face = Math.sign(loose.x - backup.start.x) || 1
        throwSegments.push({ thrower, receiver, startMs: cursor, durMs, base, endsLeg, out: false,
          callAt: receiver.catchAt + 260, wild: { to: loose, backup, gatherAt } })
        break
      }
      if (endsLeg && tag) receiver.tagAt = receiver.catchAt + 145
      const callAt = (receiver.tagAt ?? receiver.catchAt) + 90
      throwSegments.push({ thrower, receiver, startMs: cursor, durMs, base, endsLeg, out, callAt })
      cursor += durMs + (receiver.tagAt ? 370 : 195)
      thrower = receiver
    }
  }

  const runners = runs.map(advance => {
    const path = route(advance.from, advance.to)
    const batter = advance.from === "home"
    const startAtMs = caught ? flightMs + 90 : batter ? 90 : grounder ? 120 : 240
    const leg = throwSegments.find(s => s.endsLeg && s.base === advance.to)
    const contest = leg && (leg.receiver.tagAt ?? leg.receiver.catchAt!)
    const out = advance.result === "out"
    // Compress long trips without clipping the final touch in highlight clips.
    const perBase = homer ? 2140 : path.steps > 1 ? 2370 : batter ? 3100 : 2790
    const natural = startAtMs + Math.max(260, path.steps * perBase)
    // With no play on him, the runner is never slowed to meet a late relay.
    // Going on past the wild throw: he gets there only after it is past the man
    const moved = wild?.extraBase && !leg && (!batter || wild.to === "first") ? throwSegments.find(s => s.wild) : undefined
    const finishAtMs = moved ? Math.max(natural, moved.callAt + 1500)
      : contest == null ? natural : relay ? Math.min(natural, contest - 105)
      : contest + (out ? 135 : -105)
    const slide = !homer && advance.to !== "first" && path.steps > 0 &&
      (!!leg || (batter && advance.to !== "home") || (advance.to !== "home" && path.steps > 1))
    return { ...path, advance, startAtMs, finishAtMs, durationMs: finishAtMs - startAtMs, slide,
      callAt: leg?.callAt ?? finishAtMs, through: batter && advance.to === "first" }
  })
  const totalAnimMs = Math.max(flightMs + 850, ...throwSegments.map(s => s.callAt + 1050),
    ...throwSegments.map(s => s.wild ? s.wild.gatherAt + 900 : 0),
    ...runners.map(r => r.finishAtMs + (r.through ? 1900 : r.slide ? 840 : 740)))
  return { plan, touchMs, flightMs, airMs, rollMs, grounder, caught, homer, primary, fielders, throwSegments, runners, totalAnimMs }
}

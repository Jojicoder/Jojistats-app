// node scripts/validate-field-motion.mjs 2026 (Node 22.18+)
import assert from "node:assert/strict"
import { globSync, readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { fieldTimeline, bags } from "../src/components/record/fieldTimeline.ts"

import { alignment, placeRecordedFielder } from "../src/components/jbl/defense.ts"
import { parkFor, fenceDistance } from "../src/components/record/ballparks.ts"

const year = process.argv[2] ?? "2026"
let plays = 0, games = 0, longest = 0
for (const file of globSync(process.argv[3] ?? `public/jbl/seasons/${year}/**/games/*.json.gz`)) {
  const game = JSON.parse(file.endsWith(".gz") ? gunzipSync(readFileSync(file)) : readFileSync(file))
  games++
  for (const [i, ev] of game.events.entries()) {
    if (!ev.hit || game.events[i - 1]?.outcome !== "in play") continue
    const id = `${game.gameId} event ${i}`
    const lineup = ev.isTop ? game.homeLineup : game.awayLineup
    // The same spots the replay uses (defense.ts)
    const end = ev.hit.traj.at(-1)
    const defense = placeRecordedFielder({ ...((ev.isTop ? game.homeDefense : game.awayDefense)
      ?? alignment(lineup, new Map(game.boxScore?.batters.map(row => [row.name, row.position])))), P: ev.pitcher },
      ev.fielder, { x: end[0], y: end[1] })
    const code = Object.keys(defense).find(k => defense[k] === ev.fielder)
    const { traj, la, ev: velo } = ev.hit
    const park = parkFor(game.venue, game.fence)
    assert(park, game.venue)
    const plan = fieldTimeline(traj.map(([x,y,z]) => ({x,y,z})), ev.result, la, velo, ev.runnerAdvances ?? [], code, game.venue, game.fence,
      ev.throwError && { to: ev.throwError.to, by: ev.throwError.by === ev.fielder ? code : Object.keys(defense).find(k => defense[k] === ev.throwError.by), extraBase: ev.throwError.extraBase })
    const beyond = p => Math.hypot(p.x, p.y) - fenceDistance(Math.atan2(p.x, p.y), park)
    assert(plan.homer ? beyond(plan.plan.land) > 0 : beyond(plan.plan.land) <= 0, id)
    if (plan.plan.pickup) assert(beyond(plan.plan.pickup) <= 0, id)
    for (const f of plan.fielders) assert(beyond(f.target) <= 0, id)
    plays++
    longest = Math.max(longest, plan.totalAnimMs)
    assert(Number.isFinite(plan.totalAnimMs) && plan.totalAnimMs > plan.flightMs, id)
    for (const s of plan.throwSegments) {
      assert(s.thrower.catchAt <= s.thrower.throwAt && s.thrower.throwAt < s.receiver.catchAt, id)
      assert(s.receiver.catchAt < s.callAt && s.callAt < plan.totalAnimMs, id)
    }
    for (const r of plan.runners) {
      assert(r.durationMs > 0 && r.finishAtMs < plan.totalAnimMs, id)
      assert.deepEqual(r.path.at(-1), bags[r.advance.to], id)
      if (plan.homer) assert(!r.slide, id)
      if (plan.caught) assert(r.startAtMs >= plan.flightMs, id)
      const leg = plan.throwSegments.find(s => s.endsLeg && s.base === r.advance.to)
      const out = r.advance.result === "out"
      if (out) assert(leg, id)
      if (!leg) continue
      const possession = leg.receiver.tagAt ?? leg.receiver.catchAt
      assert(out ? possession < r.finishAtMs : r.finishAtMs < possession, id)
      assert(r.callAt > possession, id)
    }
  }
}
assert(plays > 0, "No plays found")
console.log(`${games} games, ${plays} plays, longest replay ${longest} ms`)

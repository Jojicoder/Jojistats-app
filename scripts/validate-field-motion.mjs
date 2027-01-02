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
  const order = { away: [...game.awayLineup], home: [...game.homeLineup] }
  const positions = team => new Map(game.boxScore?.batters.filter(row => row.team === team).map(row => [row.name, row.position]))
  const natural = { away: positions(game.away), home: positions(game.home) }
  for (const [i, ev] of game.events.entries()) {
    if (ev.type === "substitution" && ev.subType !== "pitching") {
      const lineup = order[ev.team === game.away ? "away" : "home"]
      const slot = lineup.indexOf(ev.playerOut)
      if (slot >= 0) lineup[slot] = ev.playerIn
    }
    if (!ev.hit || game.events[i - 1]?.outcome !== "in play") continue
    const id = `${game.gameId} event ${i}`
    const side = ev.isTop ? "home" : "away"
    const exported = ev.isTop ? game.homeDefense : game.awayDefense
    const defense = placeRecordedFielder({ ...(exported ?? alignment(order[side], natural[side])), P: ev.pitcher },
      ev.fielder, ev.hit, ev.result, game.venue, game.fence, ev.fielderId, !!exported, natural[side].get(ev.fielder))
    const code = Object.keys(defense).find(k => defense[k] === ev.fielder)
    if (ev.fielder) assert(code, id + " missing recorded fielder")
    if (ev.fielderId >= 0 && ev.fielder) assert.equal(code, ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"][ev.fielderId], id)
    const { traj, la, ev: velo } = ev.hit
    const park = parkFor(game.venue, game.fence)
    assert(park, game.venue)
    const plan = fieldTimeline(traj.map(([x,y,z]) => ({x,y,z})), ev.result, la, velo, ev.runnerAdvances ?? [], code, game.venue, game.fence,
      ev.throwError && { to: ev.throwError.to, by: ev.throwError.by === ev.fielder ? code : Object.keys(defense).find(k => defense[k] === ev.throwError.by), extraBase: ev.throwError.extraBase })
    const beyond = p => Math.hypot(p.x, p.y) - fenceDistance(Math.atan2(p.x, p.y), park)
    assert(plan.homer ? beyond(plan.plan.land) > 0 : beyond(plan.plan.land) <= 0, id)
    if (plan.plan.pickup) assert(beyond(plan.plan.pickup) <= 0, id)
    for (const f of plan.fielders) assert(beyond(f.target) <= 0, id)
    if (!plan.homer) {
      const at = plan.plan.error?.at ?? plan.primary.target
      const run = f => Math.hypot(f.start.x - at.x, f.start.y - at.y)
      const nearest = Math.min(...plan.fielders.map(run))
      assert(run(plan.primary) <= 100 || run(plan.primary) - nearest <= 60, id + " excessive pursuit by " + plan.primary.code)
    }
    for (const leg of plan.throwSegments) {
      if (leg.wild && leg.base === "first") {
        const f = leg.wild.backup
        assert(Math.hypot(f.start.x - f.target.x, f.start.y - f.target.y) < 150, id + " distant backup")
      }
    }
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

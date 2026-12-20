// node scripts/validate-batter.mjs (Node 22.18+)
import assert from "node:assert/strict"
import { drawBatter, CONTACT_AT, LOADED_AT } from "../src/components/record/batterSprite.ts"
import { splinePose } from "../src/components/record/spline.ts"
import { swingMotion } from "../src/components/record/swingMotion.ts"

// Recovery blends shallow copies of keys, so checking just the top-level
// object identity misses corruption of a nested hand or foot coordinate.
const keys = [{ at: 0, hand: [0, 1, 2] }, { at: 1, hand: [3, 4, 5] }]
for (const t of [-1, 0, 0.5, 1, 2]) {
  const pose = splinePose(keys.map(key => ({ ...key })), t)
  pose.hand[1] += 100
  assert.equal(keys[0].hand[1], 1)
  assert.equal(keys[1].hand[1], 4)
}

// Record local canvas paths. Rendering any earlier frame must not depend on
// the number of pitches, another player's style or the replay frame rate.
const pitch = { px: 0.2, pz: 2.5, outcome: "strike" }
const style = [50, 70, 75, 40, 50, 50, 50]
const foul = { detail: "FOUL" }
const hit = { detail: "HIT", ev: 96, la: 18 }
function frame(hand, ms, swing, build = style) {
  const paths = []
  const ctx = {
    save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, closePath() {}, fill() {},
    stroke() {},
    moveTo(...p) { paths.push(p) }, lineTo(...p) { paths.push(p) }, ellipse(...p) { paths.push(p) },
  }
  const motion = swingMotion(pitch, swing, LOADED_AT, ms)
  drawBatter(ctx, 0, 0, 1, hand, motion.t, "#123456", "#fff", { x: hand === "R" ? 110 : -110, y: -110 }, motion, build)
  assert.ok(paths.flat().every(Number.isFinite))
  return paths
}
assert.equal(swingMotion(pitch, hit, LOADED_AT, 0).t, CONTACT_AT)
const samples = [[-250, null], [0, hit], [130, { detail: "MISS" }], [250, hit], [450, hit], [620, foul], [900, null]]
const replay = () => ["R", "L"].flatMap(hand => samples.map(([ms, swing]) => frame(hand, ms, swing)))
const reference = replay()
for (const hand of ["L", "R"]) {
  for (const swing of [null, { detail: "MISS" }, foul, hit]) {
    for (let ms = -200; ms < 1400; ms += 1000 / 60) frame(hand, ms, swing, [-35, 20, 15, 65, -20, 40, 60])
  }
  assert.deepEqual(replay(), reference)
  // Replay a long sequence of fully reset frames with and without a player style.
  for (const build of [null, [-22, 76, 28, 30, -8, 79, 68]]) {
    const stance = frame(hand, 950, foul, build)
    for (let pitch = 0; pitch < 90; pitch++) {
      for (const ms of [370, 450, 620, 700, 950]) frame(hand, ms, pitch % 2 ? foul : null, build)
    }
    assert.deepEqual(frame(hand, 950, foul, build), stance)
  }
}
console.log("Batter poses repeat across takes, misses, fouls, hits and player changes")

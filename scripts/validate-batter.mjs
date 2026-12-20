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
function frame(hand, ms, swing, build = style, target = pitch, recoveryMs = 540) {
  const paths = []
  let barrel
  const ctx = {
    save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, closePath() {}, fill() {},
    stroke() {
      if (this.strokeStyle === "#c99a52") barrel = paths.at(-1)
    },
    moveTo(...p) { paths.push(p) }, lineTo(...p) { paths.push(p) }, ellipse(...p) { paths.push(p) },
  }
  const motion = swingMotion(target, swing, LOADED_AT, ms, recoveryMs)
  drawBatter(ctx, 0, 0, 1, hand, motion.t, "#123456", "#fff", { x: hand === "R" ? 110 : -110, y: -110 }, motion, build)
  assert.ok(paths.flat().every(Number.isFinite))
  assert.ok(barrel)
  return { paths, barrel }
}
assert.equal(swingMotion(pitch, hit, LOADED_AT, 0).t, CONTACT_AT)
const grounder = { ...hit, la: -4 }
const fly = { ...hit, la: 33 }
const at = (swing, ms) => swingMotion(pitch, swing, LOADED_AT, ms)
assert.equal(at(fly, 0).track, 0)
assert.ok(at(fly, 110).track > at(fly, 110).shoulders)
assert.ok(at(grounder, 300).run > at(fly, 300).run)
assert.equal(at(fly, 245).drop, 0)
assert.equal(at({ detail: "MISS" }, 200).track, 0)
assert.equal(at(foul, 245).track, 1)
assert.equal(at(foul, 620).track, 0)
assert.equal(at(foul, 620).run, 0)

// Takes must never acquire a follow-through, even on a checked swing.
const inside = { px: 1.7, pz: 3, outcome: "ball" }
const outside = { px: -0.93, pz: 2.4, outcome: "ball" }
assert.ok(swingMotion(inside, null, LOADED_AT, 0).dodge > 0.9)
assert.ok(swingMotion(outside, null, LOADED_AT, 0).check > 0.9)
for (const target of [pitch, inside, outside, { ...pitch, pz: 0.6 }]) {
  for (let ms = -220; ms < 560; ms += 10) {
    const take = swingMotion(target, null, LOADED_AT, ms)
    assert.equal(take.follow, 0)
    assert.equal(take.t, LOADED_AT)
    assert.equal(take.run + take.drop + take.track, 0)
    if (ms >= 0) assert.equal(take.plant, 1)
  }
}
// The next pitch must start from the same stance even after a slow curve.
for (const hand of ["L", "R"]) {
  const stance = frame(hand, 700, null)
  for (const duration of [356, 570]) {
    for (const target of [pitch, inside, outside]) {
      assert.deepEqual(frame(hand, duration, null, style, target, duration), stance)
      assert.deepEqual(frame(hand, duration, foul, style, target, duration), stance)
    }
  }
}

// Check screen direction after mirroring the local helmet coordinates.
function brim(hand, swing, ms) {
  const { paths } = frame(hand, ms, swing)
  const head = paths.find(p => p[2] === 11 && p[3] === 11.5)
  const bill = paths.find(p => p[2] === 6 && p[3] === 2.6)
  return { x: (bill[0] - head[0]) * (hand === "R" ? 1 : -1), y: bill[1] - head[1] }
}
for (const hand of ["R", "L"]) {
  for (const sa of [-35, 0, 35]) {
    const gaze = brim(hand, { ...fly, sa }, 190)
    assert.ok(Math.abs(gaze.x - sa / 35 * 11) < 0.01)
    assert.ok(gaze.y < brim(hand, { ...grounder, sa }, 190).y)
    assert.ok(brim(hand, { ...fly, sa }, 600).x > 0)
  }
}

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
  // Sample the falling bat on the virtual timeline, including ground contact.
  let lastY = -Infinity
  for (let ms = 220; ms <= 450; ms += 5) {
    const { drop } = swingMotion(pitch, hit, LOADED_AT, ms)
    if (drop < 0.35) continue
    const { barrel: [, y] } = frame(hand, ms, hit)
    assert.ok(y >= lastY - 1e-6 && y <= 40, "barrel rose or passed through the ground")
    lastY = y
  }
  assert.ok(lastY >= 36)
}
console.log("Batter poses repeat across takes, misses, fouls, hits and player changes")

// node scripts/validate-pitch-flight.mjs <game-export directory> [--require-flight]
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"
import { flightSample, validFlight } from "../src/sim/pitchFlight.ts"
import { pitchPosition } from "../src/components/record/pitchBall.ts"

const dir = join(process.argv[2], "games")
const kinds = new Set()
let legacy = 0
let measured = 0
for (const file of readdirSync(dir).filter(f => /^\d+-\d+\.json(\.gz)?$/.test(f))) {
  const raw = readFileSync(join(dir, file))
  const game = JSON.parse(file.endsWith(".gz") ? gunzipSync(raw) : raw)
  for (const p of game.events) {
    if (p.type !== "pitch") continue
    kinds.add(p.pitchType)
    const f = p.flight
    if (f) {
      assert(validFlight(f), file)
      const end = flightSample(f, 1)
      // Plate location is rounded to hundredths, path to thousandths.
      assert(Math.hypot(end.x - p.px, end.z - p.pz) < 0.008, file)
      measured++
    } else {
      assert(!process.argv.includes("--require-flight"), file)
      legacy++
    }
    const from = { x: 241, y: 183 }
    const plate = { x: 280 + 110 * p.px, y: 480 - 101 * (p.pz - 2.5) }
    let radius = 0
    for (let i = 0; i <= 40; ++i) {
      const { x, y, r } = pitchPosition(p, from, plate, { w: 183, h: 202 }, 2, i / 40)
      assert(Number.isFinite(x + y + r) && r > radius, file)
      radius = r
      if (!i) assert(Math.hypot(x - from.x, y - from.y) < 1e-6, file)
      if (i === 40) assert(Math.hypot(x - plate.x, y - plate.y) < 1e-6, file)
    }
  }
}
assert(legacy + measured > 0, "No pitches found")
console.log({ measured, legacy, pitchTypes: kinds.size })

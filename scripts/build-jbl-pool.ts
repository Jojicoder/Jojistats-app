// Build public/jbl/seasons/<season>/pool.json (league-wide totals for player pages).
//
//   node scripts/build-jbl-pool.ts [season]     (Node 23.6+ runs TypeScript directly)

import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
import { POOL_VERSION, poolSnapshot, type Pool } from "../src/components/jbl/pool.ts"
import type { JblGameJson, JblSeasonJson } from "../src/sim/jblJsonTypes.ts"

const season = process.argv[2] ?? "2026"
const root = process.env.JBL_JSON_ROOT ?? path.join("public", "jbl", "seasons", season)

function readGame(file: string): JblGameJson {
  const gz = path.join(root, `${file}.gz`)
  if (fs.existsSync(gz)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(gz)).toString("utf8"))
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"))
}

const seasonJson: JblSeasonJson = JSON.parse(fs.readFileSync(path.join(root, "season.json"), "utf8"))
const games = seasonJson.schedule.filter((game) => game.finalScore).map((game) => readGame(game.gameFile))
const latest = poolSnapshot(games)
const earlier = games.filter((game) => game.date < latest.through)
const pool: Pool = {
  version: POOL_VERSION,
  snapshots: earlier.length ? [latest, poolSnapshot(earlier)] : [latest],
}

const json = JSON.stringify(pool, (_, value) => (typeof value === "number" ? Math.round(value * 1e4) / 1e4 : value))
fs.writeFileSync(path.join(root, "pool.json"), json)
console.log(`JBL ${season}: pool.json through ${latest.through} from ${games.length} games (${Math.round(json.length / 1024)} KB)`)

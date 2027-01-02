// Build public/jbl/seasons/<season>/awards.json (Players of the Game and of the Week, for News).
//
//   node scripts/build-jbl-awards.ts [season]     (Node 23.6+ runs TypeScript directly)

import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
import { buildAwards } from "../src/components/jbl/awards.ts"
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
const awards = buildAwards(games, seasonJson.schedule.filter((game) => !game.finalScore).map((game) => game.date))

const json = JSON.stringify(awards)
fs.writeFileSync(path.join(root, "awards.json"), json)
console.log(`JBL ${season}: awards.json with ${awards.games.length} games and ${awards.weeks.length} weeks (${Math.round(json.length / 1024)} KB)`)

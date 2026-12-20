// One game to replay while building the animation, without touching the published data.
//
//   node scripts/make-debug-game.mjs [N]        # the N-th game of the 2027 schedule (default 1)
//   npm run dev                                 # then open http://localhost:5173/jbl/games/debug
//
// It runs the simulator for the first N games of 2027 into a temporary folder and keeps only game N as
// public/debug/game.json (git-ignored, and only served by the dev server). The game id is rewritten to
// "debug-<id>" so watching it never marks the real game as watched.
// The engine is looked for in $JBL_ENGINE_DIR, then ~/Desktop/Active/JojiBaseballEngine.

import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const engine = process.env.JBL_ENGINE_DIR ?? path.join(os.homedir(), "Desktop/Active/JojiBaseballEngine")
const exporter = path.join(engine, "build/JojiGameExport")
const n = Number(process.argv[2] ?? 1)
if (!Number.isInteger(n) || n < 1) {
  console.error("Usage: node scripts/make-debug-game.mjs [N]   (N = 1, 2, 3, ...)")
  process.exit(1)
}
if (!fs.existsSync(exporter)) {
  console.error(`Simulator not built: ${exporter}\nBuild it with: cd ${engine}/app && make game-export`)
  process.exit(1)
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "jbl-debug-"))
try {
  execFileSync(exporter, ["--season", "2027", "--draft", "--all-games", "--limit", String(n), "--out-dir", work], { stdio: "inherit" })
  const files = fs.readdirSync(path.join(work, "games")).filter((f) => /^\d{4}-\d+\.json$/.test(f)).sort()
  const file = files[n - 1]
  if (!file) throw new Error(`The simulator wrote ${files.length} games, not ${n}`)
  const game = JSON.parse(fs.readFileSync(path.join(work, "games", file), "utf8"))
  game.gameId = `debug-${game.gameId}`
  const out = path.join(root, "public/debug")
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, "game.json"), JSON.stringify(game))
  const styled = Object.keys(game.styles ?? {}).length
  console.log(`${game.away} at ${game.home} (${file}): ${game.events.length} events, ${styled} players with a style`)
  console.log("Saved public/debug/game.json. Run `npm run dev` and open /jbl/games/debug")
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}

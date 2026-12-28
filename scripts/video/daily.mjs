// One run of the daily routine: pick a game, make its highlight video, upload it to YouTube.
//
//   node scripts/video/daily.mjs [--privacy private|unlisted|public] [--out DIR] [--dry]
//
// Game choice: a random date that has a finished game nobody has posted (dates with
// no post yet first), and on that date the most exciting game (many runs, close score).
// After posting, the files move to Google Drive (see archive.mjs).
// Posted games are remembered in ~/.jbl-youtube/posted.json (YT_DIR overrides the folder).
import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { archive } from "./archive.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, "../..")
const confDir = process.env.YT_DIR ?? path.join(os.homedir(), ".jbl-youtube")
const postedFile = path.join(confDir, "posted.json")
const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const outDir = path.resolve(option("out", path.join(os.homedir(), "Desktop/JBL-videos")))
const privacy = option("privacy", "private")

const posted = new Set(fs.existsSync(postedFile) ? JSON.parse(fs.readFileSync(postedFile, "utf8")) : [])
const finished = []
for (const year of fs.readdirSync(path.join(root, "public/jbl/seasons"))) {
  const file = path.join(root, "public/jbl/seasons", year, "season.json")
  if (!fs.existsSync(file)) continue
  for (const g of JSON.parse(fs.readFileSync(file)).schedule) if (g.finalScore) finished.push(g)
}
const fresh = finished.filter((g) => !posted.has(g.gameId))
if (!fresh.length) {
  console.log("Every finished game has been posted already.")
  process.exit(0)
}
// A random date, preferring one nothing has been posted from yet, so the channel spreads over the season
const postedDates = new Set(finished.filter((g) => posted.has(g.gameId)).map((g) => g.date))
const freshDates = [...new Set(fresh.map((g) => g.date))]
const unseen = freshDates.filter((date) => !postedDates.has(date))
const pool = unseen.length ? unseen : freshDates
const newest = pool[Math.floor(Math.random() * pool.length)]
const excitement = (g) => g.finalScore.away + g.finalScore.home - Math.abs(g.finalScore.away - g.finalScore.home) * 0.5
const game = fresh.filter((g) => g.date === newest).sort((a, b) => excitement(b) - excitement(a))[0]
console.log(`${new Date().toISOString()} picked ${game.gameId}: ${game.away} ${game.finalScore.away} - ${game.finalScore.home} ${game.home} (${game.date})`)
if (args.includes("--dry")) process.exit(0)

const run = (script, scriptArgs) => new Promise((resolve, reject) => spawn(process.execPath, [path.join(here, script), ...scriptArgs], { stdio: "inherit" })
  .on("error", reject)
  .on("exit", (code) => (code ? reject(new Error(`${script} exited with ${code}`)) : resolve())))

// A macOS notification, so a failure does not go unnoticed
const notify = (message) => {
  if (process.platform !== "darwin") return
  const text = message.replace(/[\\"]/g, " ")
  spawn("osascript", ["-e", `display notification "${text}" with title "JBL Baseball"`], { stdio: "ignore" }).on("error", () => {})
}

try {
  fs.mkdirSync(outDir, { recursive: true })
  await run("make-highlight.mjs", ["--game", game.gameId, "--out", outDir])
  await run("upload-youtube.mjs", [game.gameId, "--dir", outDir, "--privacy", privacy])
  posted.add(game.gameId)
  fs.mkdirSync(confDir, { recursive: true })
  fs.writeFileSync(postedFile, JSON.stringify([...posted].sort(), null, 1))
  console.log("Posted.")
  // Already posted, so a Drive problem only leaves the files where they are
  try {
    console.log(`Moved to ${archive(game.gameId, outDir)}`)
    notify(`Posted ${game.gameId} (${privacy})`)
  } catch (error) {
    console.error(error.message)
    notify(`Posted ${game.gameId}, but not moved to Drive. ${error.message}`.slice(0, 200))
  }
} catch (error) {
  console.error(error.message)
  notify(`Failed: ${game.gameId}. ${error.message}`.slice(0, 200))
  process.exit(1)
}

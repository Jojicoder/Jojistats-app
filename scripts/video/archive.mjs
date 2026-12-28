// Moves a posted game's video, thumbnail and post text into Google Drive.
//
//   node scripts/video/archive.mjs <gameId> [--dir DIR]
//
// The folder is My Drive/動画/JBL of the Google Drive app (JBL_ARCHIVE overrides it).
// A file is removed from DIR only after its copy has been read back and matches.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

function driveFolder() {
  if (process.env.JBL_ARCHIVE) return process.env.JBL_ARCHIVE
  const cloud = path.join(os.homedir(), "Library/CloudStorage")
  const drive = fs.readdirSync(cloud).find((name) => name.startsWith("GoogleDrive-"))
  if (!drive) throw new Error("Google Drive is not set up on this Mac.")
  return path.join(cloud, drive, "My Drive/動画/JBL")
}

export function archive(gameId, dir) {
  const dest = driveFolder()
  fs.mkdirSync(dest, { recursive: true })
  for (const name of [`${gameId}.mp4`, `${gameId}-thumbnail.png`, `${gameId}.json`]) {
    const from = path.join(dir, name), to = path.join(dest, name)
    if (!fs.existsSync(from)) continue
    fs.copyFileSync(from, to)
    if (!fs.readFileSync(from).equals(fs.readFileSync(to))) throw new Error(`The copy of ${name} does not match.`)
    fs.rmSync(from)
  }
  return dest
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--dir")
  const dir = at >= 0 ? process.argv[at + 1] : path.join(os.homedir(), "Desktop/JBL-videos")
  console.log(`Moved to ${archive(process.argv[2], path.resolve(dir))}`)
}

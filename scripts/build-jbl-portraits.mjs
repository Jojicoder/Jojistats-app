// Node 22.18+ • npm run portraits:jbl [-- --check | --force]
// Registers new players (data/jbl/players.json), then renders any missing portrait.
// A portrait belongs to a player ID, a club and an age stage: the same face changes cap after a transfer
// and matures with age.
// Rendering needs Python 3.13 with bpy==5.2.6 and Pillow, and public/jbl/monograms.
// Setup: python3.13 -m venv .venv-portraits && .venv-portraits/bin/pip install -r scripts/requirements-portraits.txt
// Set PYTHON to use another interpreter. --check only needs Node.
import { TEAM_HOME_COLORS } from "../src/components/jbl/homeColors.ts"
import { ageStage, portraitFile } from "../src/components/jbl/portraitPath.ts"
import { slug } from "../src/components/jbl/slug.ts"
import { findPlayer, playerIndex, recordAges, register } from "./jbl-player-registry.mjs"
import { globSync, readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { spawnSync } from "node:child_process"
import { dirname, join } from "node:path"

const output = "public/jbl/portraits"
const registryFile = "data/jbl/players.json"
const indexFile = "src/components/jbl/playerIds.json"
const venv = ".venv-portraits/bin/python"
const python = process.env.PYTHON ?? (existsSync(venv) ? venv : "python3")
const check = process.argv.includes("--check")
const force = process.argv.includes("--force")
const json = file => JSON.parse(readFileSync(file, "utf8"))
const seasonOf = file => Number(file.match(/seasons[\\/](\d+)/)[1])

const observations = new Map()
function add(season, team, name, { origin, age } = {}) {
  if (!team || !name || name === "Automatic Runner") return
  const key = [season, team, name, origin ?? ""].join(":")
  const seen = observations.get(key) ?? { season, team, name, origin }
  seen.age ??= age
  observations.set(key, seen)
}
for (const file of globSync("public/jbl/seasons/**/games/*.json.gz")) {
  const { boxScore } = JSON.parse(gunzipSync(readFileSync(file)))
  for (const p of [...boxScore.batters, ...boxScore.pitchers]) add(seasonOf(file), p.team, p.name, { age: p.age })
}
for (const file of globSync("public/jbl/seasons/*/stats.json")) {
  const stats = json(file)
  for (const p of [...stats.pitchers, ...stats.batters]) add(seasonOf(file), p.team, p.name, { age: p.age })
}
for (const file of globSync("public/jbl/seasons/*/progression/progression.json")) {
  const data = json(file)
  for (const p of [...data.changes, ...data.retirements]) add(seasonOf(file), p.team, p.player, { age: p.ageAfter ?? p.age })
}
// Every drafted prospect gets an identity and a face on draft day, before playing a game.
for (const file of globSync("public/jbl/seasons/*/draft/prospects.json")) {
  const season = seasonOf(file)
  for (const p of json(file).prospects) {
    if (p.drafted) add(season, p.drafted.team, p.name, { origin: `draft-${season}-${p.id}`, age: p.age })
  }
}
for (const file of globSync("public/jbl/seasons/*/draft/roster-changes.json")) {
  for (const p of json(file).changes) if (p.type !== "minors") add(seasonOf(file), p.team, p.player)
}

const registry = existsSync(registryFile) ? json(registryFile) : { version: 1, nextId: 1, players: [] }
// A player signed or traded during a season is the same person at his new club: give him the new stint
// before the game appearances are registered, or he would come out as a stranger.
const added = register(registry, [...observations.values()].filter(seen => seen.origin))
for (const file of globSync("public/jbl/seasons/*/transactions.tsv")) {
  const season = seasonOf(file)
  const move = (player, team) => {
    if (player && !player.stints.some(stint => stint.team === team && stint.from === season)) {
      player.stints.push({ team, from: season })
    }
  }
  for (const row of readFileSync(file, "utf8").split("\n").filter(Boolean)) {
    const [, team, slot, out, name, prospectId, partner] = row.split("\t")
    if (slot === "trade") {
      // Find both under their old clubs (registering either if new) before moving them.
      const [going, coming] = [{ season, team, name: out }, { season, team: partner, name }].map(seen => {
        added.push(...register(registry, [seen]))
        return findPlayer(registry, seen)
      })
      move(going, partner)
      move(coming, team)
      add(season, partner, out)
    } else {
      move(registry.players.find(p => p.origin === `draft-${season}-${prospectId}`), team)
    }
    // He may not have played yet, and needs his picture in the new colours.
    add(season, team, name)
  }
}
added.push(...register(registry, observations.values()))
recordAges(registry, observations.values())
if (check && added.length) throw Error(`${added.length} unregistered players. First: ${added[0].name}`)
for (const player of added) {
  const namesake = registry.players.find(other => other !== player && other.name === player.name)
  if (namesake && namesake.id < player.id && !player.origin) {
    console.log(`Same name, registered as a new person: ${player.name} (${player.id}, like ${namesake.id}). If this is a transfer, merge them.`)
  }
}

const faceless = registry.players.filter(player => !player.face)
if (faceless.length) {
  if (check) throw Error("Players without a stored face: " + faceless.length)
  const input = faceless.map(player => ({ team: player.stints[0].team, name: player.name }))
  const result = spawnSync(python, ["scripts/jbl_face.py"], { input: JSON.stringify(input), maxBuffer: 1 << 26 })
  if (result.status !== 0) throw result.error ?? Error("Face sampling failed: " + result.stderr)
  JSON.parse(result.stdout).forEach((face, i) => (faceless[i].face = face))
}

function save(file, text) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return
  if (check) throw Error("Out of date: " + file)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file + ".tmp", text)
  renameSync(file + ".tmp", file)
}
// One player per line keeps diffs readable.
save(registryFile, `{"version":${registry.version},"nextId":${registry.nextId},"players":[\n${registry.players.map(p => JSON.stringify(p)).join(",\n")}\n]}\n`)
save(indexFile, JSON.stringify(playerIndex(registry)) + "\n")

const jobs = new Map()
let total = 0
for (const seen of observations.values()) {
  const player = findPlayer(registry, seen)
  if (!player) throw Error("No registry entry for " + seen.team + ":" + seen.name)
  const stage = ageStage(player.born == null ? null : seen.season - player.born)
  const file = portraitFile(player.id, seen.team, stage)
  if (jobs.has(file)) continue
  const colors = TEAM_HOME_COLORS[seen.team]
  if (!colors) throw Error("Check team colors for " + seen.team)
  total++
  const path = join(output, file)
  if (existsSync(path) && !force) {
    if (check) {
      const image = readFileSync(path)
      if (image.toString("ascii", 8, 12) !== "WEBP" || image.readUInt32LE(4) + 8 !== image.length) {
        throw Error("Invalid portrait: " + file)
      }
    }
    jobs.set(file, null)
    continue
  }
  const palette = [colors.primary, colors.secondary, colors.accent].map(color => color.slice(1))
  jobs.set(file, { team: seen.team, club: slug(seen.team), colors: palette, face: player.face, stage, file })
}
const missing = [...jobs.values()].filter(Boolean)
console.log(registry.players.length, "players,", total, "portraits,", missing.length, "to render")
if (missing.length) {
  if (check) throw Error("Missing JBL portraits. First missing file: " + missing[0].file)
  const result = spawnSync(python, ["scripts/render-jbl-portraits.py"], {
    input: JSON.stringify(missing), stdio: ["pipe", "inherit", "inherit"],
  })
  if (result.status !== 0) throw result.error ?? Error("Portrait rendering failed")
}

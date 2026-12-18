// Records a highlight video of one JBL game from the site's own replay.
//
//   node scripts/video/make-highlight.mjs [--game 2026-1458] [--out DIR] [--sounds DIR]
//
// Writes <gameId>.mp4 and <gameId>.json (title and description for posting).
// The page runs on a virtual clock that this script steps one frame at a time,
// so the video is smooth however slowly the machine renders.
// Catch sounds are read from outside the repository: their licence does not
// allow the files themselves to be published.
// Needs Node 22+, Chrome and ffmpeg (CHROME / FFMPEG override their paths).
import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync, gzipSync } from "node:zlib"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..")
const args = process.argv.slice(2)
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}

const FPS = 30
const WIDTH = 1280, HEIGHT = 720, PIXEL_RATIO = 1.5 // 1920x1080 output
const MAX_PLAYS = 12
const PREVIEW_PORT = 4391, DEBUG_PORT = 9391
const CHROME = process.env.CHROME ?? (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "google-chrome")
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── Pick the game and its big moments ────────────────────────────────
function readGame(season, file) {
  const base = path.join(root, "public/jbl/seasons", season, file)
  const bytes = fs.readFileSync(fs.existsSync(`${base}.gz`) ? `${base}.gz` : base)
  return JSON.parse(bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes)
}

const seasons = fs.readdirSync(path.join(root, "public/jbl/seasons")).sort().reverse()
let gameId = option("game")
let season = gameId?.split("-")[0]
let entry
for (const year of season ? [season] : seasons) {
  const file = path.join(root, "public/jbl/seasons", year, "season.json")
  if (!fs.existsSync(file)) continue
  const done = JSON.parse(fs.readFileSync(file)).schedule.filter((g) => g.finalScore)
  entry = gameId ? done.find((g) => g.gameId === gameId) : done.at(-1)
  if (entry) {
    season = year
    gameId = entry.gameId
    break
  }
}
if (!entry) throw new Error("No finished game found.")
const game = readGame(season, entry.gameFile)

// Home runs first, then the other scoring plays; shown in game order
const runs = (event) => event.scoreAfter.away + event.scoreAfter.home - event.scoreBefore.away - event.scoreBefore.home
const plays = game.events
  .map((event, index) => ({ event, index }))
  .filter(({ event }) => event.type === "play" && runs(event) > 0)
const chosen = [...plays]
  .sort((a, b) => Number(/home run/i.test(b.event.result)) - Number(/home run/i.test(a.event.result))
    || runs(b.event) - runs(a.event))
  .slice(0, MAX_PLAYS)
  .sort((a, b) => a.index - b.index)
// Each clip starts on the last pitch of the at-bat
const clips = chosen.map(({ index }) => {
  let pitch = index - 1
  while (pitch > 0 && game.events[pitch].type !== "pitch") pitch--
  return { from: pitch, to: index }
})

const outDir = path.resolve(option("out", path.join(root, "../videos")))
fs.mkdirSync(outDir, { recursive: true })
const videoPath = path.join(outDir, `${gameId}.mp4`)

const soundDir = path.resolve(option("sounds", path.join(root, "../sounds")))
// A harder pitch gets the sharper recording, and every pitch its own volume
const mittSound = (velo) => path.join(soundDir, `野球・グローブ・${velo >= 92 ? "強くキャッチ" : velo >= 83 ? "キャッチ" : "軽くキャッチ"}02.mp3`)
const mittVolume = (velo) => 0.45 + 0.55 * Math.max(0, Math.min(1, (velo - 72) / 26))

const score = `${game.away} ${entry.finalScore.away} - ${entry.finalScore.home} ${game.home}`
const homers = chosen.filter(({ event }) => /home run/i.test(event.result)).map(({ event }) => event.batter)

// ── Browser ──────────────────────────────────────────────────────────
// The replay closes the field as soon as the last event is in, so a walk-off
// would never be seen. The temporary copy of the game gets one more event.
function padGame(site) {
  const file = path.join(site, "jbl/seasons", season, entry.gameFile)
  const target = fs.existsSync(`${file}.gz`) ? `${file}.gz` : file
  const copy = { ...game, events: [...game.events, game.events.find((event) => event.type === "half_inning")] }
  const json = JSON.stringify(copy)
  fs.writeFileSync(target, target.endsWith(".gz") ? gzipSync(json) : json)
}

// Build into a temporary folder: dist/ can be renamed by cloud sync mid-run
const work = fs.mkdtempSync(path.join(os.tmpdir(), "jbl-video-"))
const profile = path.join(work, "chrome"), site = path.join(work, "site")
const vite = path.join(root, "node_modules/.bin/vite")
await new Promise((resolve, reject) => spawn(vite, ["build", "--outDir", site, "--logLevel", "error"], { cwd: root, stdio: "inherit" })
  .on("error", reject)
  .on("exit", (code) => (code ? reject(new Error("The build failed.")) : resolve())))
padGame(site)
const server = spawn(vite, ["preview", "--outDir", site, "--port", String(PREVIEW_PORT), "--strictPort"], { cwd: root, stdio: "ignore" })
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "about:blank"], { stdio: "ignore" })
let ffmpeg

// Timers, animation frames and the clock all wait for __step()
const VIRTUAL_CLOCK = `(() => {
  let now = 0, id = 0
  const timers = new Map(), frames = new Map()
  const epoch = Date.now(), RealDate = Date
  window.setTimeout = (fn, ms = 0, ...a) => (timers.set(++id, { at: now + Math.max(1, ms), fn, a }), id)
  window.setInterval = (fn, ms = 0, ...a) => (timers.set(++id, { at: now + Math.max(1, ms), every: Math.max(1, ms), fn, a }), id)
  window.clearTimeout = window.clearInterval = (key) => timers.delete(key)
  window.requestAnimationFrame = (fn) => (frames.set(++id, fn), id)
  window.cancelAnimationFrame = (key) => frames.delete(key)
  performance.now = () => now
  Date.now = () => epoch + now
  window.__step = (ms) => {
    const target = now + ms
    for (;;) {
      let next
      for (const [key, t] of timers) if (t.at <= target && (!next || t.at < next[1].at)) next = [key, t]
      if (!next) break
      const [key, t] = next
      now = t.at
      if (t.every) t.at += t.every
      else timers.delete(key)
      if (typeof t.fn === "function") t.fn(...t.a)
    }
    now = target
    const due = [...frames.values()]
    frames.clear()
    for (const fn of due) fn(now)
  }
})()`

// Only the live field, filling the frame
const STAGE = `(() => {
  const stage = document.querySelector("canvas").closest(".aspect-video").parentElement
  stage.style.cssText = "position:fixed;inset:0;margin:0;z-index:9999;background:#020617"
  stage.scrollIntoView()
})()`

const card = (lines) => `(() => {
  const el = document.createElement("div")
  el.id = "video-card"
  el.style.cssText = "position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;background:#0f3d26;color:#fff4db;font-family:'Barlow Condensed',Impact,sans-serif;font-weight:800;text-transform:uppercase;text-align:center"
  for (const [text, size] of ${JSON.stringify(lines)}) {
    const line = document.createElement("div")
    line.textContent = text
    line.style.fontSize = size + "px"
    el.appendChild(line)
  }
  document.body.appendChild(el)
})()`

try {
  let target
  for (let i = 0; i < 100 && !target; i++) {
    await sleep(100)
    try {
      await fetch(`http://localhost:${PREVIEW_PORT}/`)
      target = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json()).find((t) => t.type === "page")
    } catch { /* not up yet */ }
  }
  if (!target) throw new Error("Chrome or the preview server did not start.")
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => (socket.onopen = r))
  let id = 0
  const waiting = new Map()
  socket.onmessage = (message) => {
    const data = JSON.parse(message.data)
    waiting.get(data.id)?.(data)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, (data) => (data.error ? reject(new Error(data.error.message)) : resolve(data.result)))
    socket.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text)
    return reply.result.value
  }

  await send("Page.enable")
  await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: PIXEL_RATIO, mobile: false })
  await send("Page.addScriptToEvaluateOnNewDocument", { source: VIRTUAL_CLOCK })
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__catches = []; window.__videoCapture = true
    addEventListener("jbl-catch", (e) => window.__catches.push({ velo: e.detail.velo ?? 90 }))
    addEventListener("jbl-hit", (e) => window.__catches.push({ ev: e.detail.ev, foul: e.detail.foul }))` })
  const takeCatches = () => evaluate(`window.__catches.splice(0)`)
  const catches = []
  const silent = path.join(work, "silent.mp4")

  ffmpeg = spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", silent],
  { stdio: ["pipe", "inherit", "inherit"] })
  const encoded = new Promise((resolve, reject) => {
    ffmpeg.on("error", reject)
    ffmpeg.on("exit", (code) => (code ? reject(new Error(`ffmpeg exited with ${code}`)) : resolve()))
  })

  let frameCount = 0
  const capture = async () => {
    const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 92 })
    if (!ffmpeg.stdin.write(Buffer.from(shot.data, "base64"))) await new Promise((r) => ffmpeg.stdin.once("drain", r))
    frameCount++
  }
  // The step, then a real pause so React can render what it changed
  const step = () => evaluate(`window.__step(${1000 / FPS}), new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0) })`)
  const hold = async (seconds) => {
    for (let i = 0; i < seconds * FPS; i++) await capture()
  }
  const key = `jbl-game-idx-${gameId}`
  const openAt = async (index) => {
    await evaluate(`localStorage.setItem(${JSON.stringify(key)}, "${index}")`)
    await send("Page.navigate", { url: `http://localhost:${PREVIEW_PORT}/jbl/games/${gameId}` })
    let ready = false
    for (let i = 0; i < 200 && !ready; i++) {
      await sleep(100)
      await evaluate(`window.__step?.(50)`)
      ready = await evaluate(`location.pathname.startsWith("/jbl/games/") && !!document.querySelector("canvas") && document.fonts.status === "loaded"`)
    }
    if (!ready) throw new Error("The game page did not load.")
    await evaluate(STAGE)
    await sleep(500) // logos and fonts
    await step()
    await takeCatches() // heard before recording started
  }

  await send("Page.navigate", { url: `http://localhost:${PREVIEW_PORT}/favicon.svg` })
  await sleep(500)
  await openAt(clips[0]?.from ?? 0)
  await evaluate(card([["JBL Highlights", 56], [game.away, 88], ["at", 40], [game.home, 88], [game.date, 40]]))
  await sleep(300)
  await hold(3)

  for (const [n, clip] of clips.entries()) {
    if (n > 0) await openAt(clip.from)
    else await evaluate(`document.getElementById("video-card").remove()`)
    // Until the page has moved on past the play, plus a safety limit
    for (let frame = 0; frame < FPS * 20; frame++) {
      await step()
      if (Number(await evaluate(`localStorage.getItem(${JSON.stringify(key)})`)) >= clip.to + 2) break
      for (const sound of await takeCatches()) catches.push({ at: frameCount / FPS, ...sound })
      await capture()
    }
    console.log(`clip ${n + 1}/${clips.length}: ${game.events[clip.to].batter} ${game.events[clip.to].result}`)
  }

  await evaluate(card([["Final", 56], [`${game.away}  ${entry.finalScore.away}`, 88], [`${game.home}  ${entry.finalScore.home}`, 88]]))
  await sleep(300)
  await hold(4)

  ffmpeg.stdin.end()
  await encoded

  // Mitt pops come from the recordings when they are on hand; contact is the
  // page's own synthesized sound, rendered to a file
  const heard = []
  for (const sound of catches) {
    if (sound.velo !== undefined) {
      if (fs.existsSync(mittSound(sound.velo))) heard.push({ at: sound.at, file: mittSound(sound.velo), trim: 0.075, volume: mittVolume(sound.velo) })
    } else {
      const file = path.join(work, `hit-${heard.length}.wav`)
      fs.writeFileSync(file, Buffer.from(await evaluate(`window.__renderHit(${sound.ev ?? 80}, ${Boolean(sound.foul)})`), "base64"))
      heard.push({ at: sound.at, file, trim: 0, volume: 1 })
    }
  }
  if (heard.length) {
    // Each recording starts with about 0.08s of silence, cut so the pop lands on the catch
    const filters = heard.map(({ at, trim, volume }, i) =>
      `[${i + 1}:a]atrim=start=${trim},asetpts=PTS-STARTPTS,aresample=48000,volume=${volume.toFixed(2)},adelay=${Math.round(at * 1000)}:all=1[a${i}]`)
    const mix = `anullsrc=r=48000:cl=stereo,atrim=duration=${frameCount / FPS}[bed];[bed]${heard.map((_, i) => `[a${i}]`).join("")}amix=inputs=${heard.length + 1}:duration=first:normalize=0,alimiter=limit=0.95[out]`
    await new Promise((resolve, reject) => spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-i", silent,
      ...heard.flatMap(({ file }) => ["-i", file]),
      "-filter_complex", [...filters, mix].join(";"), "-map", "0:v", "-map", "[out]",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", videoPath], { stdio: "inherit" })
      .on("error", reject)
      .on("exit", (code) => (code ? reject(new Error(`ffmpeg exited with ${code}`)) : resolve())))
  } else {
    fs.copyFileSync(silent, videoPath)
    console.log(`No catch sounds added (${catches.length} catches, sounds read from ${soundDir}).`)
  }
  console.log(`${heard.length} sounds: ${heard.map(({ at }) => `${at.toFixed(1)}s`).join(" ")}`)

  fs.writeFileSync(path.join(outDir, `${gameId}.json`), JSON.stringify({
    title: `JBL Highlights: ${score} (${game.date})`.slice(0, 100),
    description: [
      `${score}`,
      homers.length ? `Home runs: ${homers.join(", ")}` : "",
      "",
      "JBL is a fictional baseball league. Every game is simulated.",
      "https://jojistats-app-git-main-jojicoders-projects.vercel.app/jbl",
    ].join("\n"),
  }, null, 2))
  console.log(`${videoPath} (${(frameCount / FPS).toFixed(0)}s)`)
} finally {
  if (ffmpeg && ffmpeg.exitCode === null) ffmpeg.kill()
  chrome.kill()
  server.kill()
  await sleep(500)
  fs.rmSync(work, { recursive: true, force: true })
}

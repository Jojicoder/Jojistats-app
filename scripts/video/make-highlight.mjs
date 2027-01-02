// Records a highlight video of one JBL game from the site's own replay.
//
//   node scripts/video/make-highlight.mjs [--game 2026-1458] [--out DIR]
//
// Writes <gameId>.mp4, <gameId>-thumbnail.png and <gameId>.json (title and description for posting).
// The page runs on a virtual clock that this script steps one frame at a time,
// so the video is smooth however slowly the machine renders.
// The mitt, bat, swing, slide and crowd are the same synthesized sounds the site
// plays, rendered to files in the page; the umpire's calls are the recordings in
// public/sounds/calls. Each is mixed in at the moment the page played it.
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

const SITE = "https://jojistats-app-git-main-jojicoders-projects.vercel.app"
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

// What is worth showing, by weight: scoring plays (more for home runs, big innings, lead changes and a
// walk-off), and a call overturned by the ABS challenge that decided an at-bat. The best MAX_PLAYS are
// kept and shown in game order.
const runs = (event) => event.scoreAfter.away + event.scoreAfter.home - event.scoreBefore.away - event.scoreBefore.home
const lastPlay = game.events.findLastIndex((event) => event.type === "play")
const candidates = []
game.events.forEach((event, index) => {
  if (event.type === "play" && runs(event) > 0) {
    const n = runs(event)
    const mine = event.isTop ? "away" : "home", theirs = event.isTop ? "home" : "away"
    const before = event.scoreBefore[mine] - event.scoreBefore[theirs]
    const after = event.scoreAfter[mine] - event.scoreAfter[theirs]
    let weight = 20 + 10 * n
    if (/home run/i.test(event.result)) weight += 40
    if (n >= 4) weight += 30
    if (before <= 0 && after > 0) weight += 25 // takes the lead
    else if (before < 0 && after === 0) weight += 20 // ties it
    if (event.inning > 9) weight += 15
    if (index === lastPlay && !event.isTop && event.inning >= 9 && after > 0) weight += 500 // walk-off
    candidates.push({ index, weight, kind: "play" })
  } else if (event.type === "pitch" && event.challenge?.overturned) {
    // Decisive: the at-bat ended on that pitch's side of the call (a strikeout or a walk)
    const end = game.events.findIndex((later, i) => i > index && later.type === "play")
    const result = end >= 0 ? game.events[end].result : ""
    const flipped = event.challenge.call === "ball" ? /strikes out/i.test(result) : /^walks/i.test(result)
    if (flipped) candidates.push({ index, weight: 55 + (event.inning > 9 ? 15 : 0), kind: "abs" })
  }
})
const MAX_ABS = 2
let absKept = 0
const chosen = [...candidates]
  .sort((a, b) => b.weight - a.weight)
  .filter((c) => c.kind !== "abs" || ++absKept <= MAX_ABS)
  .slice(0, MAX_PLAYS)
  .sort((a, b) => a.index - b.index)
  .map(({ index, kind }) => ({ event: game.events[index], index, kind }))
// A scoring play's clip starts on the last pitch of its at-bat; a challenge clip is that pitch
const lastPitchBefore = (index) => {
  let pitch = index - 1
  while (pitch > 0 && game.events[pitch].type !== "pitch") pitch--
  return pitch
}
const clips = chosen.map(({ index, kind }) => kind === "abs"
  ? { from: index, to: index }
  : { from: lastPitchBefore(index), to: index })
  // The last pitch of a scoring at-bat may itself be the challenged one: show it once
  .filter((clip, i, all) => all.findIndex((other) => other.from === clip.from) === i)
  // The page opens on the event before `from`; when that is the previous batter's play it shows
  // their field view first, so open one event later, on the pitch itself
  .map((clip) => ({ ...clip, start: game.events[clip.from - 1]?.type === "pitch" ? clip.from : clip.from + 1 }))

const outDir = path.resolve(option("out", path.join(root, "../videos")))
fs.mkdirSync(outDir, { recursive: true })
const videoPath = path.join(outDir, `${gameId}.mp4`)

const score = `${game.away} ${entry.finalScore.away} - ${entry.finalScore.home} ${game.home}`
const usDate = game.date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$2/$3/$1") // 09/25/2026
const homers = chosen.filter(({ event }) => event.type === "play" && /home run/i.test(event.result)).map(({ event }) => event.batter)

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
await new Promise((resolve, reject) => spawn(vite, ["build", "--outDir", site, "--logLevel", "error", "--bypass-lock"], { cwd: root, stdio: "inherit" })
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
  // Pitch mix and pitching staff show on the pitch view; on the field view they would cover right field
  const panel = stage.querySelector("div.absolute.right-4.top-4")
  if (panel) {
    panel.classList.add("video-panel")
    const style = document.createElement("style")
    style.textContent = ".video-panel{transform:scale(0.72);transform-origin:top right}"
      + " :has(> div > canvas.bg-slate-900, > canvas.bg-slate-900) > .video-panel > :not(:first-child){display:none}"
    document.head.appendChild(style)
  }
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
    addEventListener("jbl-hit", (e) => window.__catches.push({ ev: e.detail.ev, foul: e.detail.foul }))
    addEventListener("jbl-sfx", (e) => window.__catches.push({ sfx: e.detail.kind, level: e.detail.level, name: e.detail.name }))` })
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
    await send("Page.navigate", { url: `http://localhost:${PREVIEW_PORT}/jbl/games/${gameId}?pace=broadcast` })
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
  await openAt(clips[0]?.start ?? 0)
  await evaluate(card([["JBL Highlights", 56], [game.away, 88], ["at", 40], [game.home, 88], [game.date, 40]]))
  await sleep(300)
  await hold(3)

  for (const [n, clip] of clips.entries()) {
    if (n > 0) await openAt(clip.start)
    else await evaluate(`document.getElementById("video-card").remove()`)
    // Until the page has moved on past the play, plus a safety limit
    for (let frame = 0; frame < FPS * 45; frame++) {
      await step()
      if (Number(await evaluate(`localStorage.getItem(${JSON.stringify(key)})`)) >= clip.to + 2) break
      for (const sound of await takeCatches()) catches.push({ at: frameCount / FPS, ...sound })
      await capture()
    }
    console.log(`clip ${n + 1}/${clips.length}: ${game.events[clip.to].batter} ${game.events[clip.to].result ?? "ABS challenge overturned"}`)
  }

  await evaluate(card([["Final", 56], [`${game.away}  ${entry.finalScore.away}`, 88], [`${game.home}  ${entry.finalScore.home}`, 88]]))
  await sleep(300)
  await hold(4)

  ffmpeg.stdin.end()
  await encoded

  // Every sound becomes a file once (rendered in the page, or a recording of a call) and is
  // then placed at each moment it was heard
  const files = new Map()
  const fileFor = async (sound) => {
    let key, volume = 1, delay = 0, make
    if (sound.sfx === "call") {
      if (!sound.name) return null
      key = `call-${sound.name}`; volume = 0.45; delay = 0.12 // as the site plays them: a beat after the pop
      make = () => path.join(root, "public/sounds/calls", `${sound.name}.mp3`)
    } else {
      const render = sound.sfx === "glove" ? `window.__renderMitt(${sound.level ?? 80})`
        : sound.sfx === "swing" || sound.sfx === "slide" || sound.sfx === "wall" || sound.sfx === "cheer" ? `window.__renderSfx(${JSON.stringify(sound.sfx)}, ${sound.level ?? 1})`
        : sound.velo !== undefined ? `window.__renderMitt(${Math.round(sound.velo)})`
        : `window.__renderHit(${Math.round(sound.ev ?? 80)}, ${Boolean(sound.foul)})`
      key = render
      make = async () => {
        const file = path.join(work, `sound-${files.size}.wav`)
        fs.writeFileSync(file, Buffer.from(await evaluate(render), "base64"))
        return file
      }
    }
    if (!files.has(key)) files.set(key, { file: await make(), index: files.size + 1, volume, uses: [] })
    return { entry: files.get(key), delay }
  }
  let heard = 0
  for (const sound of catches) {
    const found = await fileFor(sound)
    if (!found) continue
    found.entry.uses.push(Math.round((sound.at + found.delay) * 1000))
    heard++
  }
  if (heard) {
    const entries = [...files.values()]
    const filters = []
    const labels = []
    for (const { index, volume, uses } of entries) {
      const names = uses.map((_, k) => `s${index}_${k}`)
      filters.push(`[${index}:a]aresample=48000,volume=${volume},${uses.length > 1 ? `asplit=${uses.length}` : "anull"}${names.map((n) => `[${n}x]`).join("")}`.replace(/\[(s\d+_\d+)x\]/g, (_, n) => `[${n}x]`))
      uses.forEach((at, k) => {
        filters.push(`[${names[k]}x]adelay=${at}:all=1[${names[k]}]`)
        labels.push(`[${names[k]}]`)
      })
    }
    const mix = `anullsrc=r=48000:cl=stereo,atrim=duration=${frameCount / FPS}[bed];[bed]${labels.join("")}amix=inputs=${labels.length + 1}:duration=first:normalize=0,alimiter=limit=0.95[out]`
    await new Promise((resolve, reject) => spawn(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-i", silent,
      ...entries.flatMap(({ file }) => ["-i", file]),
      "-filter_complex", [...filters, mix].join(";"), "-map", "0:v", "-map", "[out]",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", videoPath], { stdio: "inherit" })
      .on("error", reject)
      .on("exit", (code) => (code ? reject(new Error(`ffmpeg exited with ${code}`)) : resolve())))
  } else {
    fs.copyFileSync(silent, videoPath)
    console.log("No sounds in this video.")
  }
  console.log(`${heard} sounds (${files.size} different)`)

  fs.writeFileSync(path.join(outDir, `${gameId}.json`), JSON.stringify({
    title: `JBL Highlights: ${score} ${usDate}`.slice(0, 100),
    description: [
      `${score}`,
      homers.length ? `Home runs: ${homers.join(", ")}` : "",
      "",
      "Final score and full box score of this game:",
      `${SITE}/jbl/games/${gameId}?result=1`,
      "",
      "JBL is a fictional baseball league. Every game is simulated.",
      "Its teams, players and companies are made up. Real place names are used only as a setting, with no link to any real team, business or person.",
      `${SITE}/jbl`,
    ].join("\n"),
  }, null, 2))
  // Thumbnail (1280x720): both logos, the score and a one-line note
  const pub = path.join(root, "public")
  const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  const url = (file) => `file://${encodeURI(file)}`
  const away = entry.finalScore.away, home = entry.finalScore.home
  const totalHomers = game.events.filter((event) => event.type === "play" && /home run/i.test(event.result)).length
  const note = totalHomers ? `${totalHomers} Home Run${totalHomers > 1 ? "s" : ""}` : "Final"
  const team = (name) => `<div class="team"><img src="${url(path.join(pub, "jbl/combined", `${slug(name)}.png`))}"><div>${name}</div></div>`
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:B;src:url("${url(path.join(pub, "fonts/barlow-condensed-800.woff2"))}");font-weight:800}
*{margin:0;box-sizing:border-box}
body{width:1280px;height:720px;background:radial-gradient(ellipse at 50% 40%,#1d5a39 0%,#0f3d26 60%,#08271a 100%);font-family:B,Impact,sans-serif;font-weight:800;color:#fff4db;position:relative;overflow:hidden;text-transform:uppercase}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,244,219,.07) 2px,transparent 2.5px);background-size:22px 22px}
.top{position:absolute;top:0;left:0;right:0;height:112px;background:#ce392d;display:flex;align-items:center;justify-content:center;gap:24px;font-size:84px;letter-spacing:6px;font-style:italic}
.top img{width:76px;height:76px}
.row{position:absolute;top:150px;left:0;right:0;height:430px;display:flex;align-items:center;justify-content:space-between;padding:0 60px}
.team{width:340px;text-align:center}
.team img{width:290px;height:290px;object-fit:contain;filter:drop-shadow(0 10px 22px rgba(0,0,0,.55))}
.team div{font-size:46px;margin-top:10px;line-height:1}
.score{font-size:250px;line-height:1;display:flex;gap:26px;align-items:center;text-shadow:0 8px 0 rgba(0,0,0,.35)}
.score .w{color:#ffd166}.score .l{color:#cbd5c0}.score i{font-size:140px;color:#e9c46a;font-style:normal}
.bottom{position:absolute;bottom:0;left:0;right:0;height:112px;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;gap:40px;font-size:58px;letter-spacing:4px}
.bottom b{color:#ffd166;font-weight:800}
</style><body><div class="dots"></div>
<div class="top"><img src="${url(path.join(pub, "logo.png"))}">JBL Highlights</div>
<div class="row">${team(game.away)}
<div class="score"><span class="${away > home ? "w" : "l"}">${away}</span><i>-</i><span class="${home > away ? "w" : "l"}">${home}</span></div>
${team(game.home)}</div>
<div class="bottom"><span>${note}</span><b>&bull;</b><span>${usDate}</span></div></body>`
  const htmlFile = path.join(work, "thumbnail.html")
  fs.writeFileSync(htmlFile, html)
  const thumbPath = path.join(outDir, `${gameId}-thumbnail.png`)
  await new Promise((resolve, reject) => spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
    `--user-data-dir=${path.join(work, "chrome-thumb")}`, "--window-size=1280,720", `--screenshot=${thumbPath}`, url(htmlFile)], { stdio: "ignore" })
    .on("error", reject)
    .on("exit", (code) => (code ? reject(new Error(`Chrome exited with ${code}`)) : resolve())))
  console.log(thumbPath)
  console.log(`${videoPath} (${(frameCount / FPS).toFixed(0)}s)`)
} finally {
  if (ffmpeg && ffmpeg.exitCode === null) ffmpeg.kill()
  chrome.kill()
  server.kill()
  await sleep(500)
  fs.rmSync(work, { recursive: true, force: true })
}

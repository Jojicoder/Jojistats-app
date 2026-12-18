// Uploads a highlight video made by make-highlight.mjs to YouTube.
//
//   node scripts/video/upload-youtube.mjs auth                      (once: log in and allow)
//   node scripts/video/upload-youtube.mjs 2026-1458 [--dir DIR] [--privacy private|unlisted|public]
//
// Takes <gameId>.mp4, <gameId>-thumbnail.png and <gameId>.json (title, description) from DIR
// (default ../videos, the same as make-highlight.mjs) and sets the thumbnail after the upload.
// The video stays private unless --privacy says otherwise.
//
// Credentials live outside the repository, in ~/.jbl-youtube/ (YT_DIR overrides):
//   client_secret.json  the OAuth client (type: Desktop app) downloaded from Google Cloud Console
//   token.json          written by "auth"; holds the refresh token. Keep it private.
// Needs Node 22+. No packages.
import { createServer } from "node:http"
import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const confDir = process.env.YT_DIR ?? path.join(os.homedir(), ".jbl-youtube")
const secretFile = path.join(confDir, "client_secret.json")
const tokenFile = path.join(confDir, "token.json")
const SCOPE = "https://www.googleapis.com/auth/youtube.upload"
const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const command = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"))

function client() {
  if (!fs.existsSync(secretFile)) throw new Error(`Put the OAuth client file at ${secretFile} (see the steps in the chat).`)
  const json = JSON.parse(fs.readFileSync(secretFile, "utf8"))
  return json.installed ?? json.web ?? json
}

async function tokenRequest(body) {
  const { client_id, client_secret } = client()
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id, client_secret, ...body }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(`Google login failed: ${json.error_description ?? json.error}`)
  return json
}

async function auth() {
  const { client_id } = client()
  await new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const url = new URL(req.url, "http://127.0.0.1")
      const code = url.searchParams.get("code")
      if (!code) { res.end("Waiting for the code."); return }
      try {
        const redirect = `http://127.0.0.1:${server.address().port}`
        const json = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirect })
        if (!json.refresh_token) throw new Error("No refresh token came back. Remove the app at myaccount.google.com/permissions and run auth again.")
        fs.mkdirSync(confDir, { recursive: true })
        fs.writeFileSync(tokenFile, JSON.stringify({ refresh_token: json.refresh_token }), { mode: 0o600 })
        res.end("Done. You can close this tab and go back to the terminal.")
        console.log(`Saved ${tokenFile}`)
        server.close()
        resolve()
      } catch (error) {
        res.end(String(error.message))
        server.close()
        reject(error)
      }
    })
    server.listen(0, "127.0.0.1", () => {
      const redirect = `http://127.0.0.1:${server.address().port}`
      const link = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
        client_id, redirect_uri: redirect, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent",
      })
      console.log("Open this link, log in to the channel's Google account and allow:\n\n" + link + "\n")
      if (process.platform === "darwin") spawn("open", [link], { stdio: "ignore" }).on("error", () => {})
    })
  })
}

async function accessToken() {
  if (!fs.existsSync(tokenFile)) throw new Error('Not logged in yet. Run "node scripts/video/upload-youtube.mjs auth" first.')
  const { refresh_token } = JSON.parse(fs.readFileSync(tokenFile, "utf8"))
  return (await tokenRequest({ refresh_token, grant_type: "refresh_token" })).access_token
}

async function upload(gameId) {
  const dir = path.resolve(option("dir", path.join(root, "../videos")))
  const privacy = option("privacy", "private")
  if (!["private", "unlisted", "public"].includes(privacy)) throw new Error("--privacy must be private, unlisted or public.")
  const video = path.join(dir, `${gameId}.mp4`)
  const thumb = path.join(dir, `${gameId}-thumbnail.png`)
  const meta = JSON.parse(fs.readFileSync(path.join(dir, `${gameId}.json`), "utf8"))
  for (const file of [video, thumb]) if (!fs.existsSync(file)) throw new Error(`Missing ${file}`)

  const token = await accessToken()
  const auth = { Authorization: `Bearer ${token}` }
  const bytes = fs.readFileSync(video)

  // Resumable upload: first the metadata, then the file itself
  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(bytes.length) },
    body: JSON.stringify({
      snippet: { title: meta.title, description: meta.description, categoryId: "17" },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
    }),
  })
  if (!start.ok) throw new Error(`Could not start the upload (${start.status}): ${await start.text()}`)
  const location = start.headers.get("location")
  console.log(`Uploading ${video} (${(bytes.length / 1e6).toFixed(1)} MB) as ${privacy}…`)
  const done = await fetch(location, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(bytes.length) }, body: bytes })
  if (!done.ok) throw new Error(`Upload failed (${done.status}): ${await done.text()}`)
  const { id } = await done.json()

  const set = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${id}`, {
    method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: fs.readFileSync(thumb),
  })
  if (!set.ok) console.log(`Thumbnail not set (${set.status}): ${await set.text()}\nThe channel may need phone verification at youtube.com/verify.`)
  else console.log("Thumbnail set.")
  console.log(`https://www.youtube.com/watch?v=${id}  (${privacy})`)
}

try {
  if (command === "auth") await auth()
  else if (command) await upload(command)
  else console.log("Usage: upload-youtube.mjs auth | <gameId> [--dir DIR] [--privacy private|unlisted|public]")
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

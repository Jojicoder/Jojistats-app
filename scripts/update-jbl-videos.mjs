// Keeps public/jbl/videos.json, the saved copy of the channel's public videos.
// The site still reads YouTube's feed first, but that feed often answers with an error for hours.
//
//   node scripts/update-jbl-videos.mjs
import fs from "node:fs"

const CHANNEL_ID = "UCfkbWIBD6vPFqguXKRlemAA"
const FILE = "public/jbl/videos.json"
const watch = id => `https://www.youtube.com/watch?v=${id}`
const decode = text => text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&")

async function get(url) {
  return fetch(url, { headers: { "Accept-Language": "en" }, signal: AbortSignal.timeout(20000) }).catch(() => null)
}

async function fromFeed() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`)
    if (response?.ok) {
      const xml = await response.text()
      return [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map(([entry]) => {
        const tag = name => decode(entry.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? "")
        return { id: tag("yt:videoId"), title: tag("title"), published: tag("published") }
      })
    }
    await new Promise(resolve => setTimeout(resolve, 5000))
  }
  return []
}

/** Ids listed on the channel's public videos page. */
async function fromChannelPage() {
  const response = await get(`https://www.youtube.com/channel/${CHANNEL_ID}/videos`)
  const html = response?.ok ? await response.text() : ""
  return [...new Set([...html.matchAll(/"videoId":"([\w-]{11})"/g)].map(match => match[1]))]
}

/** YouTube's embed lookup answers only for videos anyone can watch. */
async function lookup(id) {
  const response = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch(id))}`)
  if (response?.ok) return { title: (await response.json()).title }
  return { gone: [401, 403, 404].includes(response?.status) }
}

const saved = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : []
const videos = new Map(saved.map(video => [video.id, video]))
const live = await fromFeed()
for (const video of live) videos.set(video.id, video)

for (const id of await fromChannelPage()) {
  if (videos.has(id)) continue
  const { title } = await lookup(id)
  const page = await get(watch(id))
  const published = page?.ok ? (await page.text()).match(/"publishDate":"([^"]+)"/)?.[1] : undefined
  if (title && published) videos.set(id, { id, title, published })
}

// Drop saved videos that have since been deleted or made private.
const listed = new Set(live.map(video => video.id))
for (const id of videos.keys()) {
  if (!listed.has(id) && (await lookup(id)).gone) videos.delete(id)
}

const list = [...videos.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published))
const text = JSON.stringify(list, null, 1) + "\n"
if (list.length && (!fs.existsSync(FILE) || fs.readFileSync(FILE, "utf8") !== text)) fs.writeFileSync(FILE, text)
console.log(`${list.length} public videos saved (${live.length} from the feed)`)

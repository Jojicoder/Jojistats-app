import { useEffect, useState } from "react"

const CHANNEL_ID = "UCfkbWIBD6vPFqguXKRlemAA"
const CHANNEL_URL = `https://www.youtube.com/channel/${CHANNEL_ID}`
const EMBED = "https://www.youtube-nocookie.com/embed"
// Every channel has an uploads playlist: its id with "UU" in place of "UC". Shown when the list cannot be read.
const UPLOADS_URL = `${EMBED}/videoseries?list=UU${CHANNEL_ID.slice(2)}`

type Video = { id: string; title: string; published: string }

/** YouTube's feed holds the latest 15 public videos. */
async function loadFeed(signal: AbortSignal): Promise<Video[]> {
  const response = await fetch("/youtube-feed", { signal })
  if (!response.ok) throw new Error(`Video feed: ${response.status}`)
  const feed = new DOMParser().parseFromString(await response.text(), "application/xml")
  return [...feed.getElementsByTagName("entry")]
    .map((entry) => {
      const text = (tag: string) => entry.getElementsByTagName(tag)[0]?.textContent ?? ""
      return { id: text("yt:videoId"), title: text("title"), published: text("published") }
    })
    .filter((video) => video.id)
}

/** The copy saved with the site, kept up to date by scripts/update-jbl-videos.mjs. */
async function loadSaved(signal: AbortSignal): Promise<Video[]> {
  const response = await fetch("/jbl/videos.json", { signal })
  return response.ok ? response.json() : []
}

/** Newest first. The feed often fails, so the saved copy keeps the list on screen. */
async function loadVideos(signal: AbortSignal): Promise<Video[]> {
  const [saved, live] = await Promise.all([loadSaved, loadFeed].map((load) => load(signal).catch(() => [])))
  const byId = new Map([...saved, ...live].map((video) => [video.id, video]))
  return [...byId.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published))
}

export default function YouTubeTab() {
  // null while loading
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    loadVideos(controller.signal)
      .then(setVideos)
      .catch(() => { if (!controller.signal.aborted) setVideos([]) })
    return () => controller.abort()
  }, [])

  const playing = videos?.find((video) => video.id === pickedId) ?? videos?.[0]

  return (
    <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display-type text-3xl text-gray-800 sm:text-4xl">{playing ? "Now playing" : "Channel highlights"}</h2>
        <a
          href={CHANNEL_URL}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-[#ce392d] px-4 py-2 text-sm font-bold text-white hover:opacity-90"
        >
          Open channel ↗
        </a>
      </div>

      {videos === null ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          {/* The player sits to the left of the list on wide screens, above it on phones */}
          <div className="min-w-0 flex-1">
            <iframe
              key={playing?.id ?? "uploads"}
              src={playing ? `${EMBED}/${playing.id}${pickedId ? "?autoplay=1" : ""}` : UPLOADS_URL}
              title={playing?.title ?? "JBL Baseball videos"}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="aspect-video w-full rounded-xl border-0 bg-black"
            />
            {!videos.length && <p className="mt-3 text-sm text-slate-600">The latest video list is unavailable. Use the channel playlist above or open YouTube.</p>}
            {playing && <p className="display-type mt-3 text-2xl leading-tight text-slate-900">{playing.title}</p>}
          </div>

          {videos.length > 0 && (
            <section className="lg:w-[350px] lg:shrink-0">
              <h3 className="jbl-section mb-3">Latest uploads · {videos.length}</h3>
              <ul className="max-h-[560px] space-y-1 overflow-y-auto">
                {videos.map((video) => (
                  <li key={video.id}>
                    <button
                      type="button"
                      onClick={() => setPickedId(video.id)}
                      aria-current={video.id === playing?.id}
                      className={`flex w-full gap-3 rounded-lg p-2 text-left transition ${video.id === playing?.id ? "bg-slate-100 ring-2 ring-inset ring-slate-500" : "hover:bg-gray-100"}`}
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
                        alt=""
                        loading="lazy"
                        className="aspect-video w-32 shrink-0 rounded-md object-cover"
                      />
                      <span className="min-w-0">
                        <span className="line-clamp-3 text-sm font-bold text-gray-800">{video.title.replace(/^JBL Highlights:\s*/, "")}</span>
                        <span className="mt-1 block text-xs text-gray-600">{video.id === playing?.id && "Playing · "}{new Date(video.published).toLocaleDateString("en-US")}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

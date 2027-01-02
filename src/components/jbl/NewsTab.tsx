import { useEffect, useMemo, useState } from "react"
import { buildAwardNews } from "./awardNews"
import { buildEconomyNews } from "./economyNews"
import { loadMarket } from "./marketData"
import type { Awards } from "./awards"
import { isGameTimeRevealed } from "./gameReveal"
import { Link } from "react-router-dom"
import { getJblData, getJblDraft, getJblAwards, getJblPlayoffs, getJblStats, getJblTransactions, JBL_SEASONS, jblTeamSlug } from "../../api/jbl"
import { DIVISIONS, DIVISION_NAMES } from "../../sim/jblSeason"
import { loadBusiness } from "./businessData"
import { buildDailyNews, type Rostered } from "./dailyNews"
import { buildDraftNews, buildNews, buildSponsorNews, buildTransactionNews, NEWS_CATEGORY_LABELS, type NewsCategory, type NewsItem } from "./news"
import type { PlayoffsJson } from "./playoffs"
import { SponsorLink } from "./SponsorLogo"
import { teamColors, teamLogoUrl } from "./teamTheme"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"

const PAGE_SIZE = 30
const CATEGORY_ORDER: (NewsCategory | "all")[] = ["all", "daily", "transactions", "offseason", "playoffs", "season", "standings", "streaks", "milestones", "mvp", "games", "economy", "sponsors"]

function formatDate(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

/** Daily notes run in the current issue and in the season of today's date. */
async function loadDaily(season: number, isCurrent: boolean): Promise<NewsItem[]> {
  const today = new Date().toLocaleDateString("en-CA")
  const year = Number(today.slice(0, 4))
  if (!isCurrent && season !== year) return []
  const draft = await getJblDraft().catch(() => null)
  const roster = (draft?.progression as { changes?: Rostered[] } | null)?.changes ?? []
  const clubs = await loadBusiness(JBL_SEASONS.includes(year) ? year : season).catch(() => [])
  const last = JBL_SEASONS.includes(year - 1) ? await loadBusiness(year - 1).catch(() => []) : []
  return buildDailyNews(today, roster, clubs, new Map(last.length ? [[year - 1, last]] : []))
}

const SERIF = { fontFamily: 'Georgia, "Times New Roman", serif' }

function Kicker({ item }: { item: NewsItem }) {
  return (
    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#8c2f1b]">
      {NEWS_CATEGORY_LABELS[item.category]}
      <span className="ml-2 font-normal tracking-normal text-stone-500">{formatDate(item.date)}</span>
      {item.importance === 3 && <span className="ml-2 bg-[#8c2f1b] px-1.5 py-0.5 text-white">Top story</span>}
    </p>
  )
}

function StoryLinks({ item }: { item: NewsItem }) {
  const keepSeason = useKeepJblSeason()
  if (!item.gameId && !item.teams.length) return null
  const link = "underline decoration-stone-400 underline-offset-2 hover:text-[#8c2f1b]"
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
      {item.gameId && <Link to={keepSeason(`/jbl/games/${item.gameId}`)} className={`font-bold ${link}`}>Watch the game →</Link>}
      {item.teams.slice(0, 3).map((team) => (
        <Link key={team} to={keepSeason(`/jbl/teams/${jblTeamSlug(team)}`)} className={link}>{team}</Link>
      ))}
    </p>
  )
}

/** The picture on the front page: the clubs' marks on their colors. */
function CoverArt({ item }: { item: NewsItem }) {
  const clubs = item.teams.slice(0, 2)
  const first = clubs[0] ? teamColors(clubs[0]).primary : "#44403c"
  const second = clubs[1] ? teamColors(clubs[1]).primary : "#1c1917"
  return (
    <div className="flex h-56 items-center justify-center gap-8 overflow-hidden sm:h-96"
      style={{ background: `linear-gradient(115deg, ${first}, ${second} 140%)` }}>
      {clubs.length
        ? clubs.map((team) => <img key={team} src={teamLogoUrl(team)} alt={team} className="h-4/5 max-w-[45%] object-contain drop-shadow-xl" />)
        : <span className="text-5xl font-bold italic text-white" style={SERIF}>JBL</span>}
    </div>
  )
}

function Lead({ item }: { item: NewsItem }) {
  return (
    <section>
      <CoverArt item={item} />
      <div className="mt-4">
        <Kicker item={item} />
        <h3 className="mt-2 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl" style={SERIF}>{item.headline}</h3>
        <p className="mt-3 text-lg leading-relaxed first-letter:float-left first-letter:mr-2 first-letter:text-6xl first-letter:font-bold first-letter:leading-[0.85]" style={SERIF}>{item.body}</p>
        {item.company && <div className="clear-both pt-3"><SponsorLink id={item.company} scale={2} /></div>}
        <StoryLinks item={item} />
      </div>
    </section>
  )
}

function Story({ item }: { item: NewsItem }) {
  return (
    <section className="mb-5 break-inside-avoid border-b border-stone-300 pb-4">
      <Kicker item={item} />
      <div className="mt-1.5 flex items-start gap-3">
        <h3 className={`min-w-0 flex-1 font-bold leading-tight ${item.importance === 3 ? "text-2xl" : "text-lg"}`} style={SERIF}>{item.headline}</h3>
        {item.teams[0] && <img src={teamLogoUrl(item.teams[0])} alt="" className="h-10 w-10 shrink-0 object-contain" />}
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-stone-700" style={SERIF}>{item.body}</p>
      {item.company && <div className="mt-2"><SponsorLink id={item.company} scale={1.25} /></div>}
      <StoryLinks item={item} />
    </section>
  )
}

export default function NewsTab({
  selectedTeamName,
  season,
  played,
  isCurrent,
}: {
  selectedTeamName?: string
  season: number
  played: boolean
  isCurrent: boolean
}) {
  const [news, setNews] = useState<NewsItem[] | null>(null)
  const [error, setError] = useState("")
  const [category, setCategory] = useState<NewsCategory | "all">("all")
  const [topOnly, setTopOnly] = useState(false)
  const [teamOnly, setTeamOnly] = useState(true)
  const [visible, setVisible] = useState(PAGE_SIZE)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      played ? getJblData(undefined, season) : null,
      played ? getJblPlayoffs(season) : null,
      // The current season also announces the next draft
      getJblDraft(isCurrent ? undefined : season).catch(() => null),
      played ? getJblTransactions(season) : [],
      played ? getJblStats(season) : null,
      played ? loadBusiness(season).catch(() => []) : [],
      loadDaily(season, isCurrent),
      played ? getJblAwards(season).catch(() => null) : null,
      isCurrent || season === new Date().getFullYear() ? loadMarket().catch(() => null) : null,
    ])
      .then(([data, playoffs, draft, moves, stats, clubs, daily, awards, market]) => {
        if (cancelled) return
        const items = data ? buildNews(data.season, playoffs as PlayoffsJson | null, DIVISIONS, DIVISION_NAMES) : []
        if (draft) items.push(...buildDraftNews(draft))
        // The draft files may already be next season's; prospect ids only match within their own season
        items.push(...buildTransactionNews(moves, stats, draft?.season === season ? draft.prospects : null))
        items.push(...buildSponsorNews(season, clubs))
        items.push(...daily)
        if (market) items.push(...buildEconomyNews(market))
        if (awards) items.push(...buildAwardNews(awards as Awards, isGameTimeRevealed, selectedTeamName && teamOnly ? selectedTeamName : undefined, clubs))
        setNews(items.sort((a, b) => b.date.localeCompare(a.date) || b.importance - a.importance))
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load JBL news.")
      })
    return () => {
      cancelled = true
    }
  }, [season, played, isCurrent, selectedTeamName, teamOnly])

  const filtered = useMemo(() => {
    if (!news) return []
    return news.filter(
      (item) =>
        (category === "all" || item.category === category) &&
        (!topOnly || item.importance === 3) &&
        (!selectedTeamName || !teamOnly || item.teams.includes(selectedTeamName)),
    )
  }, [news, category, topOnly, teamOnly, selectedTeamName])

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: 0 }
    for (const item of news ?? []) {
      if (selectedTeamName && teamOnly && !item.teams.includes(selectedTeamName)) continue
      if (topOnly && item.importance !== 3) continue
      result.all += 1
      result[item.category] = (result[item.category] ?? 0) + 1
    }
    return result
  }, [news, selectedTeamName, teamOnly, topOnly])

  if (error) return <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">{error}</div>
  if (!news) return <div className="p-4 text-sm text-gray-500">Loading...</div>

  const shown = filtered.slice(0, visible)
  // The front page takes the biggest of the newest stories; the next three run beside it
  const front = [...shown.slice(0, 12)].sort((a, b) => b.importance - a.importance)
  const [lead, ...others] = front
  const briefs = others.slice(0, 3)
  const groups: { month: string; items: NewsItem[] }[] = []
  for (const item of shown) {
    if (item === lead || briefs.includes(item)) continue
    const last = groups[groups.length - 1]
    if (last && last.month === item.date.slice(0, 7)) last.items.push(item)
    else groups.push({ month: item.date.slice(0, 7), items: [item] })
  }

  const tab = (active: boolean) =>
    `border-b-2 px-1 py-1 text-xs font-bold uppercase tracking-widest ${
      active ? "border-[#8c2f1b] text-[#8c2f1b]" : "border-transparent text-stone-600 hover:text-stone-900"
    }`

  // An <article> keeps the page's headings out of the scoreboard typeface
  return (
    <article className="bg-[#f8f4ea] px-4 py-6 text-stone-900 shadow-md ring-1 ring-black/10 sm:px-8">
      <div className="text-center">
        <p className="flex justify-between border-b border-stone-900 pb-1 text-[11px] uppercase tracking-[0.2em] text-stone-600">
          <span>{season} season</span>
          <span>{shown[0] ? formatDate(shown[0].date) : "No issue"}</span>
        </p>
        <h2 className="py-3 text-5xl font-bold italic leading-none tracking-tight sm:text-7xl" style={SERIF}>The Diamond Dispatch</h2>
        <p className="border-y-4 border-double border-stone-900 py-1 text-xs uppercase tracking-[0.25em]">
          The magazine of the JBL · {filtered.length} stories
        </p>
      </div>

      <div role="group" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-b border-stone-900 py-2" aria-label="News sections">
        {CATEGORY_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setCategory(key)
              setVisible(PAGE_SIZE)
            }}
            aria-pressed={category === key}
            className={tab(category === key)}
          >
            {NEWS_CATEGORY_LABELS[key]} <span className="opacity-60">{counts[key] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-4 text-xs text-stone-600">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={topOnly}
            onChange={(event) => {
              setTopOnly(event.target.checked)
              setVisible(PAGE_SIZE)
            }}
          />
          Top stories only
        </label>
        {selectedTeamName && (
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={teamOnly}
              onChange={(event) => {
                setTeamOnly(event.target.checked)
                setVisible(PAGE_SIZE)
              }}
            />
            Only {selectedTeamName}
          </label>
        )}
      </div>

      {!lead && <p className="py-12 text-center text-sm italic text-stone-500" style={SERIF}>No stories match these filters.</p>}

      {lead && (
        <div className="mt-4 grid gap-6 border-b-4 border-double border-stone-900 pb-6 lg:grid-cols-[2fr_1fr]">
          <Lead key={lead.id} item={lead} />
          {briefs.length > 0 && (
            <div className="lg:border-l lg:border-stone-300 lg:pl-6">
              <p className="mb-3 border-b-2 border-stone-900 pb-1 text-xs font-black uppercase tracking-[0.2em]">Also in this issue</p>
              {briefs.map((item) => <Story key={item.id} item={item} />)}
            </div>
          )}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.month} className="mt-6">
          <h3 className="mb-4 flex items-center gap-3 text-sm italic text-stone-600 before:h-px before:flex-1 before:bg-stone-400 after:h-px after:flex-1 after:bg-stone-400" style={SERIF}>
            {new Date(`${group.month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
          </h3>
          <div className="gap-7 [column-rule:1px_solid_#d6d3d1] md:columns-2 xl:columns-3">
            {group.items.map((item) => <Story key={item.id} item={item} />)}
          </div>
        </section>
      ))}

      {filtered.length > visible && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setVisible((n) => n + PAGE_SIZE)}
            className="border-2 border-stone-900 px-6 py-2 text-sm font-bold uppercase tracking-widest hover:bg-stone-900 hover:text-white"
          >
            Turn the page ({filtered.length - visible} left)
          </button>
        </div>
      )}
    </article>
  )
}

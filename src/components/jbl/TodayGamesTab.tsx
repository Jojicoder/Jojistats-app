import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { getJblPreviews, getJblRecentForm, getJblScheduleForDate, getJblSeasonOverview, JBL_SEASONS, jblTeamSlug, type JblPreviewGame, type JblRecentForm, type JblScheduleGame } from "../../api/jbl"
import { teamBadge, teamColors } from "./teamTheme"
import { gameStorageKey, isGameRevealed, isPregameOpen } from "./gameReveal"
import { useKeepJblSeason } from "../../hooks/useKeepJblSeason"
import { useResetOnChange } from "../../hooks/useResetOnChange"

function formatLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function shiftDate(value: string, amount: number) {
  const date = parseLocalDate(value)
  date.setDate(date.getDate() + amount)
  return formatLocalDate(date)
}

function getWeekDates(value: string) {
  const selected = parseLocalDate(value)
  const mondayOffset = selected.getDay() === 0 ? -6 : 1 - selected.getDay()
  selected.setDate(selected.getDate() + mondayOffset)

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(selected)
    date.setDate(selected.getDate() + index)
    return formatLocalDate(date)
  })
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      <path fill="currentColor" d="M5 3.4v9.2L12 8 5 3.4Z" />
    </svg>
  )
}

export default function TodayGamesTab({
  selectedTeamName,
  season,
  current,
  openingDay,
}: {
  selectedTeamName?: string
  season: number
  current: number
  openingDay: string | null
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const keepSeason = useKeepJblSeason()
  const today = formatLocalDate(new Date())
  const requestedDate = searchParams.get("date")
  const requestedYear = Number(requestedDate?.slice(0, 4))
  // On the current season any date can be browsed, apart from another season's
  const hasRequestedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDate ?? "") &&
    (requestedYear === season || (season === current && !JBL_SEASONS.includes(requestedYear)))
  // Other seasons start on their opening day
  const selectedDate = hasRequestedDate ? requestedDate! : season === current ? today : openingDay ?? today
  const [games, setGames] = useState<JblScheduleGame[] | null>(null)
  const [previews, setPreviews] = useState<Map<string, JblPreviewGame>>(new Map())
  const [recentForm, setRecentForm] = useState<Map<string, JblRecentForm>>(new Map())
  const [error, setError] = useState("")
  const [nextOpening, setNextOpening] = useState<string | null>(null)

  // Between seasons the current one is over, so point at the next published schedule
  useEffect(() => {
    if (season !== current || !JBL_SEASONS.includes(current + 1)) return
    getJblSeasonOverview(current + 1).then((next) => setNextOpening(next.openingDay)).catch(() => {})
  }, [season, current])

  /** Picking a day in another JBL season also moves the header to it. */
  const setSelectedDate = (date: string) =>
    setSearchParams((params) => {
      const next = new URLSearchParams(params)
      const year = Number(date.slice(0, 4))
      if (JBL_SEASONS.includes(year)) {
        if (year === current) next.delete("season")
        else next.set("season", String(year))
      }
      next.set("date", date)
      return next
    }, { replace: true })

  useResetOnChange([selectedDate], () => {
    setGames(null)
    setPreviews(new Map())
    setError("")
  })

  useEffect(() => {
    let cancelled = false

    const loadGames = () => {
      getJblScheduleForDate(selectedDate, season)
        .then((data) => {
          if (!cancelled) setGames(data)
        })
        .catch(() => {
          if (!cancelled) setError("Failed to load games for this date.")
        })
    }

    loadGames()
    // Starters and win probabilities are optional: they only exist from 2027.
    getJblPreviews(selectedDate, season)
      .then((list) => {
        if (!cancelled) setPreviews(new Map(list.map((preview) => [preview.gameId, preview])))
      })
      .catch(() => {})
    getJblRecentForm(selectedDate, season)
      .then((forms) => { if (!cancelled) setRecentForm(forms) })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [selectedDate, season])

  const displayDate = parseLocalDate(selectedDate)
  const isToday = selectedDate === today
  const weekDates = getWeekDates(selectedDate)
  const sortedGames = useMemo(() => {
    if (!games || !selectedTeamName) return games
    return [...games].sort((a, b) => {
      const aIncludesTeam = a.away === selectedTeamName || a.home === selectedTeamName
      const bIncludesTeam = b.away === selectedTeamName || b.home === selectedTeamName
      return Number(bIncludesTeam) - Number(aIncludesTeam)
    })
  }, [games, selectedTeamName])

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-green-700">
              {isToday ? "Today" : "Schedule"} {games && `· ${games.length} ${games.length === 1 ? "game" : "games"}`}
            </p>
            <h2 className="mt-1 text-3xl leading-none text-green-950">
              {displayDate.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {openingDay && selectedDate !== openingDay && (
              <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 hover:bg-slate-200" onClick={() => setSelectedDate(openingDay)}>Opening day</button>
            )}
            {!isToday && season === current && (
              <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 hover:bg-slate-200" onClick={() => setSelectedDate(today)}>Today</button>
            )}
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => event.target.value && setSelectedDate(event.target.value)}
              aria-label="Select game date"
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700"
            />
          </div>
        </div>
        <div className="mt-4 overflow-x-auto pb-1">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weekDates.map((dateValue) => {
              const date = parseLocalDate(dateValue)
              const isSelected = dateValue === selectedDate
              const dateIsToday = dateValue === today

              return (
                <button
                  key={dateValue}
                  type="button"
                  onClick={() => setSelectedDate(dateValue)}
                  aria-pressed={isSelected}
                  className={`rounded-lg border px-1 py-1.5 text-center transition ${
                    isSelected
                      ? "border-green-900 bg-green-900 text-white shadow-sm"
                      : dateIsToday
                      ? "border-green-300 bg-green-50 text-green-900 hover:bg-green-100"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <span className="block text-[11px] font-bold uppercase tracking-wide">
                    {date.toLocaleDateString("en-US", { weekday: "short" })}
                  </span>
                  <span className="block text-2xl font-extrabold leading-none">
                    {date.getDate()}
                  </span>
                  <span className="mt-0.5 block h-2.5 text-[8px] font-bold uppercase">
                    {dateIsToday ? "Today" : ""}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {!games && !error && (
        <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">
          Loading games...
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-white p-6 text-sm text-red-500 shadow-sm">{error}</div>
      )}

      {games?.length === 0 && (
        <div className="rounded-2xl bg-white px-6 py-10 text-center shadow-sm">
          <p className="text-lg font-bold text-gray-800">
            {isToday ? "No games today" : "No games scheduled"}
          </p>
          {!isToday && (
            <p className="mt-1 text-sm text-gray-500">
              Choose another date on the calendar to see the day’s matchups.
            </p>
          )}
          {season === current && nextOpening && selectedDate < nextOpening && (
            <button
              type="button"
              onClick={() => setSelectedDate(nextOpening)}
              className="mt-4 rounded-xl bg-green-900 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
            >
              See the {current + 1} schedule
            </button>
          )}
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDate(selectedDate, -1))}
              className="rounded-xl bg-[#f7f8f3] px-4 py-2 text-sm font-semibold text-green-900"
            >
              Previous day
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDate(selectedDate, 1))}
              className="rounded-xl bg-[#f7f8f3] px-4 py-2 text-sm font-semibold text-green-900"
            >
              Next day
            </button>
          </div>
        </div>
      )}

      {sortedGames && sortedGames.length > 0 && (
        <div key={selectedDate} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sortedGames.map((game, index) => {
            // Brand identity color for the "which team is this" label/score
            // text — not a uniform simulation, so always the home (default)
            // color set. The away set includes near-white colors for some
            // teams (e.g. Bronx Wolves), which would be invisible as text
            // on a white card.
            const awayColor = teamColors(game.away).primary
            const homeColor = teamColors(game.home).primary
            const isActuallyFinal = game.status === "final" || Boolean(game.finalScore)
            // The whole day's games are simulated to completion in one
            // batch, so a "final" result is sitting there the moment the
            // date exists — hide it behind the same reveal a real
            // broadcast would have (or until someone actually watches the
            // replay) so today's games aren't spoiled on sight.
            const revealed = !isActuallyFinal || isGameRevealed(
              game.date,
              gameStorageKey(game.gameId, game.away, game.home, game.date),
            )
            const isFinal = isActuallyFinal && revealed
            const awayWon = Boolean(isFinal && game.finalScore && game.finalScore.away > game.finalScore.home)
            const homeWon = Boolean(isFinal && game.finalScore && game.finalScore.home > game.finalScore.away)
            const statusLabel = isFinal ? "Final" : isActuallyFinal ? "Live" : "Scheduled"
            const winnerColor = awayWon ? awayColor : homeWon ? homeColor : "#14532d"
            const preview = isPregameOpen(game.date) ? previews.get(game.gameId) : undefined
            // Set the pregame odds against the result once it may be shown.
            const favorite = preview ? (preview.winProbability.away >= 0.5 ? "away" : "home") : null
            const upset = Boolean(preview && isFinal && favorite && (favorite === "away" ? homeWon : awayWon))

            return (
              <div
                key={game.gameId}
                className={`jbl-card-in rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                  isFinal ? "ring-1 ring-gray-100" : ""
                }`}
                style={{
                  animationDelay: `${Math.min(index * 55, 440)}ms`,
                  boxShadow: isFinal
                    ? `0 1px 2px rgba(15, 23, 42, 0.06), 0 0 0 1px rgba(15, 23, 42, 0.04), 0 12px 30px color-mix(in srgb, ${winnerColor} 13%, transparent)`
                    : undefined,
                }}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isFinal ? "bg-gray-100 text-gray-500" : "bg-[#f7f8f3] text-gray-500"
                    }`}
                  >
                    {statusLabel}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    JBL
                  </span>
                </div>
                <div className="space-y-2">
                  {([
                    { name: game.away, color: awayColor, won: awayWon, score: game.finalScore?.away },
                    { name: game.home, color: homeColor, won: homeWon, score: game.finalScore?.home },
                  ] as const).map((side) => (
                    <div
                      key={side.name}
                      className={`flex items-center justify-between rounded-lg px-1.5 py-1 transition ${
                        side.won ? "bg-gray-50" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {teamBadge(side.name, "lg")}
                        <Link
                          to={keepSeason(`/jbl/teams/${jblTeamSlug(side.name)}`)}
                          className={`text-sm font-semibold hover:underline ${
                            side.won ? "text-green-900" : "text-gray-700"
                          }`}
                          style={side.won ? { color: side.color, textShadow: `0 0 18px color-mix(in srgb, ${side.color} 20%, transparent)` } : undefined}
                        >
                          {side.name}
                        </Link>
                      </div>
                      {isFinal && side.score !== undefined && (
                        <span
                          className={`text-xl font-extrabold tabular-nums ${
                            side.won ? "text-green-900" : "text-gray-400"
                          }`}
                          style={side.won ? { color: side.color } : { opacity: 0.58 }}
                        >
                          {side.score}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {isFinal && (game.winPitcher || game.lossPitcher || game.savePitcher) && (
                  <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-xs text-gray-600">
                    {game.winPitcher && <p><span className="font-bold text-green-800">W</span> {game.winPitcher}</p>}
                    {game.lossPitcher && <p><span className="font-bold text-red-600">L</span> {game.lossPitcher}</p>}
                    {game.savePitcher && <p><span className="font-bold text-blue-700">SV</span> {game.savePitcher}</p>}
                  </div>
                )}
                {preview && (
                  <div className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-600">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Pregame</span>
                      {upset && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-800">Upset</span>}
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 flex-1 truncate" title={preview.awayStarter.name}>
                        <span className="font-semibold text-gray-800">{preview.awayStarter.name}</span>{" "}
                        <span className="text-gray-400">{preview.awayStarter.hand}HP</span>
                      </p>
                      <p className="min-w-0 flex-1 truncate text-right" title={preview.homeStarter.name}>
                        <span className="font-semibold text-gray-800">{preview.homeStarter.name}</span>{" "}
                        <span className="text-gray-400">{preview.homeStarter.hand}HP</span>
                      </p>
                    </div>
                    {(recentForm.get(game.away) || recentForm.get(game.home)) && (
                      <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-gray-500">
                        {[game.away, game.home].map((team, side) => {
                          const form = recentForm.get(team)
                          return (
                            <p key={team} className={`flex min-w-0 flex-1 items-center gap-1.5 ${side ? "justify-end" : ""}`}>
                              {form ? (
                                <>
                                  <span className="font-mono font-bold tabular-nums text-gray-700">{form.wins}-{form.losses}</span>
                                  <span className="flex gap-0.5">
                                    {form.last5.map((result, i) => (
                                      <span key={i} className={`inline-block w-3.5 rounded-sm text-center text-[9px] font-black leading-[14px] ${result === "W" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>{result}</span>
                                    ))}
                                  </span>
                                </>
                              ) : null}
                            </p>
                          )
                        })}
                      </div>
                    )}
                    <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-gray-100">
                      <div style={{ width: `${preview.winProbability.away * 100}%`, background: awayColor }} />
                      <div className="flex-1" style={{ background: homeColor, opacity: 0.55 }} />
                    </div>
                    <div className="mt-1 flex justify-between font-mono text-[11px] font-bold tabular-nums text-gray-500">
                      <span>{Math.round(preview.winProbability.away * 100)}% · {preview.moneyline.away > 0 ? "+" : ""}{preview.moneyline.away}</span>
                      <span>{preview.moneyline.home > 0 ? "+" : ""}{preview.moneyline.home} · {Math.round(preview.winProbability.home * 100)}%</span>
                    </div>
                  </div>
                )}
                {game.venue && (
                  <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-xs text-gray-600">
                    <p>
                      <span className="font-bold text-gray-700">Venue:</span>{" "}
                      {game.venue}
                    </p>
                  </div>
                )}
                {/* A game that hasn't been played has no details to open yet */}
                {game.gameFile && <Link
                  to={keepSeason(`/jbl/games/${game.gameId}?team=${
                    encodeURIComponent(selectedTeamName ?? game.away)
                  }&date=${selectedDate}`)}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-center text-sm font-semibold text-green-900 transition hover:bg-gray-50"
                >
                  <PlayIcon />
                  View game details
                </Link>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

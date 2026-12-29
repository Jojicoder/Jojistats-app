import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { getGames, getOpeningDay, MLB_SEASON } from "../../api/mlb"
import { useResetOnChange } from "../../hooks/useResetOnChange"
import { parseSeason, withSeason } from "./season"
import { teamPath } from "./teamPath"
import type { MLBGame } from "./types"

// ── Today's Games ─────────────────────────────────────────────────────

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

function RunnerStatus({
  offense,
}: {
  offense: NonNullable<MLBGame["linescore"]>["offense"]
}) {
  const bases = [
    { label: "3B", occupied: Boolean(offense?.third) },
    { label: "2B", occupied: Boolean(offense?.second) },
    { label: "1B", occupied: Boolean(offense?.first) },
  ]

  return (
    <div className="flex items-center gap-1.5" aria-label="Base runners">
      {bases.map(({ label, occupied }) => (
        <span
          key={label}
          title={`${label}: ${occupied ? "Occupied" : "Empty"}`}
          className={`flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold ${
            occupied ? "bg-amber-400 text-amber-950" : "bg-gray-100 text-gray-400"
          }`}
        >
          {label}
        </span>
      ))}
    </div>
  )
}

export default function TodayGamesTab({
  selectedTeamId,
  season,
}: {
  selectedTeamId?: number | null
  season: number
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const today = formatLocalDate(new Date())
  const requestedDate = searchParams.get("date")
  const requestedYear = Number(requestedDate?.slice(0, 4))
  // A date counts only if it belongs to the season in the header (this season may run into next year)
  const hasRequestedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDate ?? "") &&
    (requestedYear === season || (season === MLB_SEASON && requestedYear > season))
  const [opening, setOpening] = useState<{ season: number; date: string | null } | null>(null)
  const openingDate = opening?.season === season ? opening.date : null
  // Past seasons start on opening day; this season starts on today
  const selectedDate = hasRequestedDate
    ? requestedDate!
    : season === MLB_SEASON ? today : openingDate ?? (opening?.season === season ? `${season}-04-15` : null)
  const [games, setGames] = useState<MLBGame[] | null>(null)
  const [error, setError] = useState("")

  useResetOnChange([selectedDate], () => {
    setGames(null)
    setError("")
  })

  useEffect(() => {
    let cancelled = false
    getOpeningDay(season)
      .then((date) => !cancelled && setOpening({ season, date }))
      .catch(() => !cancelled && setOpening({ season, date: null }))
    return () => {
      cancelled = true
    }
  }, [season])

  /** Picking a day in another year also moves the header to that season. */
  const setSelectedDate = (date: string) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      const year = parseSeason(date.slice(0, 4))
      if (year === MLB_SEASON) next.delete("season")
      else next.set("season", String(year))
      next.set("date", date)
      return next
    }, { replace: true })

  useEffect(() => {
    if (!selectedDate) return
    let cancelled = false

    const loadGames = () => {
      getGames(selectedDate)
        .then((data) => {
          if (cancelled) return
          setGames(data)
          setError("")
        })
        .catch(() => {
          if (!cancelled) setError("Failed to load games for this date.")
        })
    }

    loadGames()
    const refreshId = window.setInterval(loadGames, 30_000)

    return () => {
      cancelled = true
      window.clearInterval(refreshId)
    }
  }, [selectedDate])

  const sortedGames = useMemo(() => {
    if (!games || !selectedTeamId) return games

    return [...games].sort((a, b) => {
      const aIncludesTeam =
        a.teams.away.team.id === selectedTeamId || a.teams.home.team.id === selectedTeamId
      const bIncludesTeam =
        b.teams.away.team.id === selectedTeamId || b.teams.home.team.id === selectedTeamId
      return Number(bIncludesTeam) - Number(aIncludesTeam)
    })
  }, [games, selectedTeamId])

  if (!selectedDate) {
    return <div className="rounded-2xl bg-white p-6 text-sm text-gray-500 shadow-sm">Loading games...</div>
  }

  const displayDate = parseLocalDate(selectedDate)
  const isToday = selectedDate === today
  const weekDates = getWeekDates(selectedDate)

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
            {openingDate && selectedDate !== openingDate && (
              <button onClick={() => setSelectedDate(openingDate)} className="rounded-lg bg-slate-100 px-3 py-2 text-sm hover:bg-slate-200">Opening day</button>
            )}
            {!isToday && season === MLB_SEASON && (
              <button onClick={() => setSelectedDate(today)} className="rounded-lg bg-slate-100 px-3 py-2 text-sm hover:bg-slate-200">Today</button>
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
          <p className="text-lg font-bold text-gray-800">No games scheduled</p>
          <p className="mt-1 text-sm text-gray-500">
            MLB has no games scheduled for this date. Try the previous or next day.
          </p>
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sortedGames.map((game) => {
          const isFinal = game.status.abstractGameState === "Final"
          const isLive = game.status.abstractGameState === "Live"
          const isPreview = game.status.abstractGameState === "Preview"
          const gameTime = new Date(game.gameDate).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          })
          const liveLabel = [
            game.linescore?.inningHalf,
            game.linescore?.currentInningOrdinal,
          ].filter(Boolean).join(" ")
          return (
            <div key={game.gamePk} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isLive
                      ? "bg-green-100 text-green-700"
                      : isFinal
                      ? "bg-gray-100 text-gray-500"
                      : "bg-[#f7f8f3] text-gray-500"
                  }`}
                >
                  {isLive ? `● Live${liveLabel ? ` · ${liveLabel}` : ""}` : isFinal ? game.status.detailedState : gameTime}
                </span>
                {isLive && (
                  <span className="text-xs font-semibold text-gray-500">
                    {game.linescore?.outs ?? 0} out{game.linescore?.outs === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {([game.teams.away, game.teams.home] as const).map((side, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={`https://www.mlbstatic.com/team-logos/${side.team.id}.svg`}
                        alt=""
                        className="h-6 w-6 shrink-0 object-contain"
                      />
                      <Link
                        to={teamPath(side.team.id, season)}
                        className={`text-sm font-semibold ${
                          side.isWinner ? "text-green-900" : "text-gray-700"
                        } hover:underline`}
                      >
                        {side.team.name}
                      </Link>
                    </div>
                    {(isFinal || isLive) && side.score !== undefined && (
                      <span
                        className={`text-xl font-extrabold tabular-nums ${
                          side.isWinner ? "text-green-900" : "text-gray-400"
                        }`}
                      >
                        {side.score}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {isLive && (
                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                  <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
                    Runners
                  </span>
                  <RunnerStatus offense={game.linescore?.offense} />
                </div>
              )}
              {isFinal && game.decisions && (
                <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-xs text-gray-600">
                  {game.decisions.winner && <p><span className="font-bold text-green-800">W</span> {game.decisions.winner.fullName}</p>}
                  {game.decisions.loser && <p><span className="font-bold text-red-600">L</span> {game.decisions.loser.fullName}</p>}
                  {game.decisions.save && <p><span className="font-bold text-blue-700">SV</span> {game.decisions.save.fullName}</p>}
                </div>
              )}
              {isPreview && (
                <div className="mt-4 space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-xs text-gray-500">
                    <span className="font-bold text-gray-700">Venue:</span>{" "}
                    {game.venue?.name ?? "To be announced"}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#f7f8f3] p-2">
                      <span className="block font-bold text-gray-400">Away starter</span>
                      <span className="mt-0.5 block font-semibold text-gray-700">
                        {game.teams.away.probablePitcher?.fullName ?? "TBD"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#f7f8f3] p-2">
                      <span className="block font-bold text-gray-400">Home starter</span>
                      <span className="mt-0.5 block font-semibold text-gray-700">
                        {game.teams.home.probablePitcher?.fullName ?? "TBD"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              <Link
                to={withSeason(`/mlb/games/${game.gamePk}?teamId=${
                  selectedTeamId ?? game.teams.away.team.id
                }&date=${selectedDate}&live=${isLive ? "1" : "0"}`, season)}
                className="mt-4 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-center text-sm font-semibold text-green-900 transition hover:bg-gray-50"
              >
                View game details
              </Link>
            </div>
          )
        })}
        </div>
      )}
    </div>
  )
}

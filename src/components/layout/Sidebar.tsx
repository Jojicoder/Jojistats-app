import { useMemo, useState } from "react"
import type {
  Player,
  SavedBattingGameEntry,
  SavedPitchingGameEntry,
} from "../../types"

type SidebarSortKey = "jersey" | "name" | "position"

type SidebarProps = {
  players: Player[]
  activePlayerId: string
  setActivePlayerId: (playerId: string) => void
  savedEntriesByPlayer?: Record<string, SavedBattingGameEntry[]>
  pitchingEntriesByPlayer?: Record<string, SavedPitchingGameEntry[]>
  mode?: "batting" | "pitching"
}

export default function Sidebar({
  players,
  activePlayerId,
  setActivePlayerId,
}: SidebarProps) {
  const [sortBy, setSortBy] = useState<SidebarSortKey>("jersey")

  const [expanded, setExpanded] = useState(false)

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name)
      if (sortBy === "position") {
        const pos = a.positions[0].localeCompare(b.positions[0])
        if (pos !== 0) return pos
        return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999)
      }
      return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999)
    })
  }, [players, sortBy])

  return (
    <aside className="h-fit w-full shrink-0 rounded-2xl bg-white p-3 shadow-sm lg:w-60 xl:w-72">
      <button
        type="button"
        className="flex w-full items-center justify-between px-1 py-1 text-green-900 lg:hidden"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Team Roster ({players.length})
        <span className="text-sm">{expanded ? "Close −" : "Switch player +"}</span>
      </button>
      <div className={expanded ? "mt-3 lg:mt-0" : "hidden lg:block"}>
        <div className="flex min-w-0 flex-col gap-3 lg:block">
          <div className="hidden min-w-0 lg:block">
            <h2 className="text-base font-bold text-gray-900">Team Roster</h2>
            <p className="mt-0.5 text-xs text-gray-400">{players.length} players</p>
          </div>

          <div className="min-w-0 lg:mt-4">
            <label className="block text-xs font-bold uppercase tracking-widest text-gray-400">Sort by</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SidebarSortKey)}
              className="mt-1 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600"
            >
              <option value="jersey">Jersey Number</option>
              <option value="name">Name</option>
              <option value="position">Position</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex max-h-[45dvh] flex-col gap-1.5 overflow-y-auto lg:max-h-none">
          {sortedPlayers.map((player) => {
            const isActive = player.id === activePlayerId

            return (
              <button
                key={player.id}
                type="button"
                onClick={() => {
                  setActivePlayerId(player.id)
                  setExpanded(false)
                }}
                className={`flex w-full min-w-0 shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left transition ${
                  isActive
                    ? "bg-green-900 text-white"
                    : "bg-[#f7f8f3] text-gray-800 hover:bg-[#eef0e9]"
                }`}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "border border-green-200 bg-green-50 text-green-900"
                }`}>
                  {player.jerseyNumber != null ? player.jerseyNumber : "—"}
                </div>

                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="truncate text-base font-semibold">
                    {player.name}
                  </p>
                  <p className={`mt-0.5 truncate text-sm ${isActive ? "text-green-200" : "text-gray-500"}`}>
                    {formatPlayerPositions(player)}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </aside>
  )
}

function formatPitchingRole(role: Player["pitchingRole"]) {
  if (role === "starter") return "SP"
  if (role === "reliever") return "RP"
  if (role === "closer") return "CL"
  return null
}

function formatPlayerPositions(player: Player) {
  const role = formatPitchingRole(player.pitchingRole)
  return player.positions
    .map((position) => position === "P" ? `P / ${role ?? "RP"}` : position)
    .join(", ")
}

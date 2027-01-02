import { useState } from "react"
import { findPlayerId } from "./playerId"
import { ageStage, portraitFile, PRIME } from "./portraitPath"
import { teamBadge, teamLogoUrl } from "./teamTheme"

type PortraitSize = "profile" | "leader" | "award" | "row" | "cutin"

const styles = {
  profile: "h-20 w-20 border-2 border-white/60 bg-blue-50 sm:h-28 sm:w-28",
  leader: "h-14 w-14 bg-gray-100",
  award: "h-12 w-12 bg-gray-100",
  row: "h-9 w-9 bg-gray-100",
  cutin: "aspect-square w-full",
}

export default function PlayerPortrait({ team, name, season, size }: {
  team: string
  name: string
  season: number
  size: PortraitSize
}) {
  const player = findPlayerId(team, name, season)
  const stage = ageStage(player?.age ?? null)
  // If this age's image is not rendered yet, last season's look stands in.
  const sources = player
    ? [stage, stage > PRIME ? stage - 1 : PRIME].map((s) => `/jbl/portraits/${portraitFile(player.id, team, s)}`)
    : []
  const [failed, setFailed] = useState<string[]>([])
  const src = sources.find((source) => !failed.includes(source))
  const profile = size === "profile"

  // New call-ups may appear in the game files before their portraits are rendered.
  if (!src) return teamBadge(team, profile ? "xl" : size === "leader" ? "lg" : "md")

  return (
    <>
      {profile && (
        <img src={teamLogoUrl(team)} alt="" className="hidden h-12 w-12 shrink-0 object-contain min-[420px]:block" />
      )}
      <img
        key={src}
        src={src}
        alt={profile ? name : ""}
        loading={profile || size === "cutin" ? "eager" : "lazy"}
        onError={() => setFailed((list) => [...list, src])}
        className={`shrink-0 object-cover ${size === "cutin" ? "" : "rounded-full"} ${styles[size]}`}
      />
    </>
  )
}

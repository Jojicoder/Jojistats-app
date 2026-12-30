import { useState } from "react"
import { playerId } from "./playerId"
import { portraitFile } from "./portraitPath"
import { teamBadge, teamLogoUrl } from "./teamTheme"

type PortraitSize = "profile" | "leader" | "award" | "row"

const styles = {
  profile: "h-14 w-14 border border-white/40 bg-blue-50 sm:h-16 sm:w-16",
  leader: "h-14 w-14 bg-gray-100",
  award: "h-12 w-12 bg-gray-100",
  row: "h-9 w-9 bg-gray-100",
}

export default function PlayerPortrait({ team, name, season, size }: {
  team: string
  name: string
  season?: number
  size: PortraitSize
}) {
  const id = playerId(team, name, season)
  const src = id ? `/jbl/portraits/${portraitFile(id, team)}` : ""
  const [failed, setFailed] = useState("")
  const profile = size === "profile"

  // New call-ups may appear in the game files before their portraits are rendered.
  if (!src || failed === src) return teamBadge(team, profile ? "xl" : size === "leader" ? "lg" : "md")

  return (
    <>
      {profile && (
        <img src={teamLogoUrl(team)} alt="" className="hidden h-12 w-12 shrink-0 object-contain min-[420px]:block" />
      )}
      <img
        key={src}
        src={src}
        alt={profile ? name : ""}
        loading={profile ? "eager" : "lazy"}
        onError={() => setFailed(src)}
        className={`shrink-0 rounded-full object-cover ${styles[size]}`}
      />
    </>
  )
}

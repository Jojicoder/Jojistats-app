import type { CSSProperties } from "react"
import { jblTeamSlug } from "../../api/jbl"

export type TeamColors = { primary: string; secondary: string; accent: string }


const TEAM_HOME_COLORS: Record<string, TeamColors> = {
  // North Division — New York
  "Brooklyn Hammers":       { primary: "#3b82f6", secondary: "#1e3a8a", accent: "#fbbf24" },
  "Bronx Wolves":           { primary: "#ef4444", secondary: "#1f2937", accent: "#94a3b8" },
  "Queens Titans":          { primary: "#10b981", secondary: "#065f46", accent: "#ffffff" },
  "Harlem Eagles":          { primary: "#f97316", secondary: "#1c1917", accent: "#fef3c7" },
  "Staten Island Foxes":    { primary: "#eab308", secondary: "#1e3a8a", accent: "#ffffff" },
  "Newark Knights":         { primary: "#8b5cf6", secondary: "#1e1b4b", accent: "#c4b5fd" },
  // Mid Division — Philadelphia
  "Fishtown Ferals":        { primary: "#14b8a6", secondary: "#0f172a", accent: "#a3e635" },
  "Kensington Iron":        { primary: "#f59e0b", secondary: "#374151", accent: "#ffffff" },
  "Germantown Colonials":   { primary: "#a855f7", secondary: "#1e1b4b", accent: "#fbbf24" },
  "Manayunk Runners":       { primary: "#22c55e", secondary: "#14532d", accent: "#ffffff" },
  "Fairmount Rams":         { primary: "#ec4899", secondary: "#1f2937", accent: "#ffffff" },
  "South Philly Stallions": { primary: "#64748b", secondary: "#1f2937", accent: "#fbbf24" },
  // South Division — DC / MD / VA
  "Georgetown Ravens":      { primary: "#06b6d4", secondary: "#0c4a6e", accent: "#ffffff" },
  "Capitol Hill Senators":  { primary: "#be123c", secondary: "#1e3a8a", accent: "#ffffff" },
  "Anacostia Kings":        { primary: "#84cc16", secondary: "#1f2937", accent: "#fbbf24" },
  "Alexandria Cannons":     { primary: "#6366f1", secondary: "#1e1b4b", accent: "#c7d2fe" },
  "Bethesda Blaze":         { primary: "#f43f5e", secondary: "#1f2937", accent: "#fb923c" },
  "Silver Spring Ghosts":   { primary: "#94a3b8", secondary: "#1e293b", accent: "#ffffff" },
}

// Road uniforms, drawn from each team's logo: a light road jersey (or the logo's dark colour where the
// logo is dark) with the cap and trousers in the logo's main colour, and its second colour for the trim.
const TEAM_AWAY_COLORS: Record<string, TeamColors> = {
  // North Division — New York
  "Brooklyn Hammers":       { primary: "#f3efe0", secondary: "#1d4ed8", accent: "#facc15" }, // blue hammers, yellow handles
  "Bronx Wolves":           { primary: "#e5e7eb", secondary: "#b91c1c", accent: "#4b5563" }, // grey wolf, red throat
  "Queens Titans":          { primary: "#eef0e6", secondary: "#047857", accent: "#065f46" }, // green crest, cream helm
  "Harlem Eagles":          { primary: "#f6efe4", secondary: "#ea580c", accent: "#292524" }, // orange beak, cream head
  "Staten Island Foxes":    { primary: "#1e3a8a", secondary: "#eab308", accent: "#ffffff" }, // gold fox, navy outline
  "Newark Knights":         { primary: "#ddd6fe", secondary: "#6d28d9", accent: "#f8fafc" }, // lilac helmet, purple plume
  // Mid Division — Philadelphia
  "Fishtown Ferals":        { primary: "#134e4a", secondary: "#14b8a6", accent: "#bef264" }, // teal cat, lime eyes
  "Kensington Iron":        { primary: "#4b5563", secondary: "#f59e0b", accent: "#f3f4f6" }, // grey anvil, orange glow
  "Germantown Colonials":   { primary: "#efe7d6", secondary: "#6d28d9", accent: "#f59e0b" }, // purple hat, gold trim
  "Manayunk Runners":       { primary: "#f1efe3", secondary: "#15803d", accent: "#14532d" }, // green shoe, cream wing
  "Fairmount Rams":         { primary: "#f5ede0", secondary: "#be185d", accent: "#f9a8d4" }, // pink horns, cream face
  "South Philly Stallions": { primary: "#e5e0d0", secondary: "#a16207", accent: "#facc15" }, // grey horse, gold stripe
  // South Division — DC / MD / VA
  "Georgetown Ravens":      { primary: "#0f2a4a", secondary: "#38bdf8", accent: "#f8fafc" }, // blue bird, navy outline
  "Capitol Hill Senators":  { primary: "#1e3a5f", secondary: "#be123c", accent: "#f8fafc" }, // navy dome, red wave
  "Anacostia Kings":        { primary: "#f1efe0", secondary: "#4d7c0f", accent: "#d4a017" }, // lime mane, gold crown
  "Alexandria Cannons":     { primary: "#e7e5e4", secondary: "#1e40af", accent: "#8b5cf6" }, // blue cannon, purple wheel
  "Bethesda Blaze":         { primary: "#f5efe6", secondary: "#c2410c", accent: "#ef4444" }, // flame orange and red
  "Silver Spring Ghosts":   { primary: "#27355b", secondary: "#94a3b8", accent: "#f8fafc" }, // navy cap, pale ghost
}

export function teamColors(name: string, side: "home" | "away" = "home"): TeamColors {
  const table = side === "away" ? TEAM_AWAY_COLORS : TEAM_HOME_COLORS
  return table[name] ?? { primary: "#6b7280", secondary: "#374151", accent: "#ffffff" }
}

function readableTextColor(hex: string) {
  const value = hex.replace("#", "")
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  const luminance = (red * 299 + green * 587 + blue * 114) / 1000
  return luminance > 155 ? "#111827" : "#ffffff"
}

export function jblThemeStyle(teamName: string): CSSProperties {
  const colors = teamName ? teamColors(teamName) : { primary: "#17644b", secondary: "#0c352f", accent: "#f4ca68" }
  const seed = teamName.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const accentX = 18 + (seed * 17) % 64
  const accentY = 4 + (seed * 11) % 38
  const patternAngle = 118 + (seed * 13) % 44

  return {
    "--mlb-primary": colors.primary,
    "--mlb-secondary": colors.secondary,
    "--mlb-background": colors.primary,
    "--mlb-on-primary": readableTextColor(colors.primary),
    "--mlb-accent": colors.accent,
    "--mlb-accent-x": `${accentX}%`,
    "--mlb-accent-y": `${accentY}%`,
    "--mlb-pattern-angle": `${patternAngle}deg`,
  } as CSSProperties
}

export function teamLogoUrl(name: string): string {
  return `/jbl/combined/${jblTeamSlug(name)}.png`
}

type TeamBadgeSize = "md" | "lg" | "xl" | "2xl" | "3xl"

const TEAM_BADGE_SIZE_CLASS: Record<TeamBadgeSize, { frame: string; image: string }> = {
  md: { frame: "h-11 w-11", image: "h-[38px] w-[38px]" },
  lg: { frame: "h-14 w-14", image: "h-[48px] w-[48px]" },
  xl: { frame: "h-20 w-20", image: "h-[70px] w-[70px]" },
  "2xl": { frame: "h-28 w-28", image: "h-[96px] w-[96px]" },
  "3xl": { frame: "h-36 w-36", image: "h-[124px] w-[124px]" },
}

export function teamBadge(name: string, size: TeamBadgeSize = "md") {
  const sizeClass = TEAM_BADGE_SIZE_CLASS[size]
  return (
    <span className={`inline-flex ${sizeClass.frame} shrink-0 items-center justify-center`}>
      <img
        src={teamLogoUrl(name)}
        alt={name}
        className={`block ${sizeClass.image} object-contain`}
        loading="lazy"
      />
    </span>
  )
}

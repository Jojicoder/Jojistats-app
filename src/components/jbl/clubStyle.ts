import { teamColors } from "./teamTheme"

const lightness = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16)
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114
}

/** A club's colours for a panel: the darker carries white type, the other picks out details. */
export function clubTones(team: string) {
  const { primary, secondary } = teamColors(team)
  const [dark, bright] = lightness(primary) < lightness(secondary) ? [primary, secondary] : [secondary, primary]
  return {
    dark,
    bright,
    /** The bright colour lifted so it reads on the dark one. */
    glow: `color-mix(in srgb, ${bright} 55%, white)`,
    band: { background: `linear-gradient(120deg, ${dark}, color-mix(in srgb, ${dark} 55%, #0b1220))` },
  }
}

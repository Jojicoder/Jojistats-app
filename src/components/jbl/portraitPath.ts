// Used by the static renderer and the browser.
import { slug } from "./slug.ts"

/** One image per player and club, so earlier clubs keep their photo after a transfer. */
export function portraitFile(playerId: string, team: string) {
  return `${playerId}/${slug(team)}.webp`
}

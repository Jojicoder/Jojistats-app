// Used by the static renderer and the browser.
import { slug } from "./slug.ts"

// Youngest age of each look. "prime" is the base face and has no file suffix.
const AGE_STAGES = [["rookie", 0], ["young", 22], ["prime", 26], ["seasoned", 31], ["veteran", 35], ["elder", 39]] as const
export const PRIME = 2

export function ageStage(age: number | null) {
  return age === null ? PRIME : AGE_STAGES.findLastIndex(([, from]) => age >= from)
}

/** One image per player, club and age stage, so earlier seasons keep their photo. */
export function portraitFile(playerId: string, team: string, stage: number) {
  const suffix = stage === PRIME ? "" : "-" + AGE_STAGES[stage][0]
  return `${playerId}/${slug(team)}${suffix}.webp`
}

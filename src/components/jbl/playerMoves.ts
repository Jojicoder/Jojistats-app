import type { JblTransaction } from "../../api/jbl"

export type PlayerMove = { date: string; text: string }

/**
 * The releases, signings and trades of one man, oldest first, found from any club he played for.
 * Moves name players by club and name, so follow him from club to club in both directions.
 */
export function playerMoves(moves: JblTransaction[], team: string, name: string): PlayerMove[] {
  const ordered = [...moves].sort((a, b) => a.date.localeCompare(b.date))
  const arrival = (move: JblTransaction, club: string) => {
    if (move.slot !== "trade") return move.team === club && move.signed === name ? { from: null } : null
    if (move.team === club && move.signed === name) return { from: move.partner }
    return move.partner === club && move.released === name ? { from: move.team } : null
  }
  const departure = (move: JblTransaction, club: string) => {
    if (move.slot !== "trade") return move.team === club && move.released === name ? { to: null } : null
    if (move.team === club && move.released === name) return { to: move.partner }
    return move.partner === club && move.signed === name ? { to: move.team } : null
  }

  const found: PlayerMove[] = []
  // Back to where he started
  let club = team
  let before = "9999"
  for (const move of [...ordered].reverse()) {
    if (move.date >= before) continue
    const came = arrival(move, club)
    if (!came) continue
    found.unshift({ date: move.date, text: came.from ? `Traded from the ${came.from} to the ${club}` : `Signed by the ${club}` })
    if (!came.from) break
    club = came.from
    before = move.date
  }
  // And on from this club
  club = team
  let after = found.at(-1)?.date ?? ""
  for (const move of ordered) {
    if (move.date <= after) continue
    const left = departure(move, club)
    if (!left) continue
    found.push({ date: move.date, text: left.to ? `Traded from the ${club} to the ${left.to}` : `Released by the ${club}` })
    if (!left.to) break
    club = left.to
    after = move.date
  }
  return found
}

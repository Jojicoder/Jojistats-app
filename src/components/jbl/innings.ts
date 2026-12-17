// Game files store innings as outs / 3 rounded to one decimal (0.3, 0.7), so
// totals must be rebuilt from whole outs.
export const toOuts = (ip: number) => Math.round(ip * 3)

/** Baseball notation: 17.2 means 17 innings and 2 outs. */
export function formatInnings(ip: number) {
  const outs = toOuts(ip)
  return `${Math.floor(outs / 3)}.${outs % 3}`
}

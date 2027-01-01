// Engine samples are equally spaced in time. Every triple is x (catcher's
// right), distance to home and height, all in thousandths of a foot.
export type PitchFlight = {
  ms: number
  rpm: number
  axis: [number, number, number]
  xyz: number[]
}

export function validFlight(f?: PitchFlight): f is PitchFlight {
  if (!f || !(f.ms > 0 && f.ms < 1000) || !Number.isFinite(f.rpm)
      || !Array.isArray(f.axis) || f.axis.length !== 3 || !f.axis.every(Number.isFinite)) return false
  const a = f.xyz
  if (!Array.isArray(a) || a.length < 6 || a.length % 3 || !a.every(Number.isFinite)
      || a[a.length - 2] !== 0) return false
  for (let i = 4; i < a.length; i += 3) if (a[i] >= a[i - 3]) return false
  return true
}

export function flightSample(f: PitchFlight, t: number) {
  const a = f.xyz
  const n = a.length / 3 - 1
  const pos = Math.max(0, Math.min(1, t)) * n
  const i = Math.min(Math.floor(pos), n - 1)
  const u = pos - i
  const coord = (j: number) => (a[j] + u * (a[j + 3] - a[j])) / 1000
  return { x: coord(3 * i), dist: coord(3 * i + 1), z: coord(3 * i + 2) }
}

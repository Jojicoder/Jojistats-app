// Motion through keyframes without the stop at every pose that easing each
// segment on its own gives. Monotone cubic (Fritsch–Carlson): speed carries
// through a key, nothing overshoots, and a value held between two keys stays put.

function channel(times: number[], values: number[], i: number, t: number) {
  const slope = (k: number) => (values[k + 1] - values[k]) / (times[k + 1] - times[k])
  const tangent = (k: number) => {
    if (k === 0 || k === values.length - 1) return 0
    const before = slope(k - 1)
    const after = slope(k)
    if (before * after <= 0) return 0
    const h0 = times[k] - times[k - 1]
    const h1 = times[k + 1] - times[k]
    const w0 = 2 * h1 + h0
    const w1 = h1 + 2 * h0
    return (w0 + w1) / (w0 / before + w1 / after)
  }
  const h = times[i + 1] - times[i]
  const s = (t - times[i]) / h
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * values[i] + (s3 - 2 * s2 + s) * h * tangent(i)
    + (-2 * s3 + 3 * s2) * values[i + 1] + (s3 - s2) * h * tangent(i + 1)
}

/** The pose at time `t`; every field but `at` is a number or a list of them. */
export function splinePose<P extends { at: number }>(poses: P[], t: number): P {
  // Callers adjust joints in place. Even an exact endpoint must own its
  // arrays, including when the key was made with a shallow object spread.
  if (t <= poses[0].at) return structuredClone(poses[0])
  if (t >= poses[poses.length - 1].at) return structuredClone(poses[poses.length - 1])
  const i = poses.findIndex((p) => p.at > t) - 1
  const times = poses.map((p) => p.at)
  const out = { at: t } as Record<string, unknown>
  for (const key of Object.keys(poses[0])) {
    if (key === "at") continue
    const rows = poses.map((p) => (p as Record<string, unknown>)[key] as number | number[])
    out[key] = Array.isArray(rows[0])
      ? rows[0].map((_, axis) => channel(times, rows.map((r) => (r as number[])[axis]), i, t))
      : channel(times, rows as number[], i, t)
  }
  return out as P
}

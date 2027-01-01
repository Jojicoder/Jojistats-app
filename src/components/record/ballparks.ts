// JBL BallparkConfig in JojiBaseballEngine/include/PlayResolutionEngine.h.
// Historic games store only the venue. New games snapshot their own wall.
export type FencePost = [bearing: number, distance: number, height: number]
export type Ballpark = { corner: number; gap: number; center: number; height: number; fence?: FencePost[] }
export const ballparks = new Map<string, Ballpark>([
  ["Knights Field", { corner: 312, gap: 358, center: 400, height: 7 }],
  ["Queens Coliseum", { corner: 332, gap: 375, center: 412, height: 8 }],
  ["Iron Yard", { corner: 312, gap: 358, center: 398, height: 7 }],
  ["Wolf Den", { corner: 316, gap: 363, center: 406, height: 7 }],
  ["Eagle Park", { corner: 325, gap: 368, center: 404, height: 7 }],
  ["Fox Field", { corner: 330, gap: 372, center: 408, height: 7 }],
  ["Ferals Field", { corner: 312, gap: 356, center: 397, height: 7 }],
  ["Iron Works", { corner: 316, gap: 360, center: 402, height: 7 }],
  ["Colonial Field", { corner: 324, gap: 368, center: 404, height: 7 }],
  ["Canal Park", { corner: 328, gap: 370, center: 406, height: 7 }],
  ["Fairmount Field", { corner: 330, gap: 374, center: 408, height: 7 }],
  ["Stallions Field", { corner: 332, gap: 376, center: 410, height: 7 }],
  ["Ravens Nest", { corner: 318, gap: 360, center: 402, height: 7.5 }],
  ["Capitol Park", { corner: 325, gap: 370, center: 406, height: 7 }],
  ["Kings Yard", { corner: 306, gap: 355, center: 400, height: 7 }],
  ["Cannon Field", { corner: 322, gap: 366, center: 404, height: 7 }],
  ["Blaze Arena", { corner: 324, gap: 368, center: 405, height: 7 }],
  ["Silver Spring Stadium", { corner: 336, gap: 378, center: 414, height: 8 }],
])

export function parkFor(venue?: string, fence?: FencePost[]): Ballpark | undefined {
  const base = ballparks.get(venue ?? "")
  if (!fence || fence.length < 2) return base
  return { corner: fence[0][1], gap: fence.find(p => p[0] === -25)?.[1] ?? 365,
    center: fence.find(p => p[0] === 0)?.[1] ?? 400, height: fence[0][2], fence }
}

// Match fenceDistanceFeetAtAngle in BallPhysicsEngine.cpp. The old curve
// remains available for games without a known venue and non-JBL replays.
export function fenceDistance(angle: number, park?: Ballpark) {
  const degrees = Math.min(45, Math.abs(angle) * 180 / Math.PI)
  if (!park) return 400 - 70 * (degrees / 45) ** 2
  if (park.fence) {
    const theta = Math.sign(angle) * degrees
    const sin = (d: number) => Math.sin(d * Math.PI / 180)
    for (let i = 1; i < park.fence.length; i++) {
      const [a, ra] = park.fence[i - 1], [b, rb] = park.fence[i]
      if (theta <= b) return ra * rb * sin(b - a) / (ra * sin(theta - a) + rb * sin(b - theta))
    }
  }
  if (degrees <= 25) return park.center + (park.gap - park.center) * degrees / 25
  return park.gap + (park.corner - park.gap) * (degrees - 25) / 20
}

// Screen-space clearance for the oversized replay figures. Store the lowest
// wall cap in each pixel column, including both sides of height changes.
export function outfieldLayout(park: Ballpark, scale: number, cx: number, homeY: number) {
  const tops = new Float32Array(Math.ceil(cx * 2)).fill(-Infinity)
  const posts = park.fence ?? Array.from({ length: 91 }, (_, i) =>
    [i - 45, fenceDistance((i - 45) * Math.PI / 180, park), park.height] as FencePost)
  const screen = ([angle, r]: FencePost) => ({
    x: cx + Math.sin(angle * Math.PI / 180) * r * scale,
    y: homeY - Math.cos(angle * Math.PI / 180) * r * scale,
  })
  for (let i = 1; i < posts.length; i++) {
    const a = screen(posts[i - 1]), b = screen(posts[i])
    const n = Math.max(1, Math.ceil(Math.abs(b.x - a.x) * 2))
    for (let j = 0; j <= n; j++) {
      const x = Math.floor(a.x + (b.x - a.x) * j / n)
      tops[x] = Math.max(tops[x], a.y + (b.y - a.y) * j / n - posts[i - 1][2] * scale)
    }
  }
  const edge = (x: number, halfWidth: number) => {
    let y = -Infinity
    for (let i = Math.max(0, Math.floor(x - halfWidth)); i <= Math.min(tops.length - 1, Math.ceil(x + halfWidth)); i++) {
      y = Math.max(y, tops[i])
    }
    return y
  }
  const size = Math.max(0.52, scale * 1.1)
  // wallHeight (feet) is only given for a catch against the wall.
  const place = (p: { x: number; y: number }, jump: boolean, wallHeight?: number) => {
    if (p.y > homeY - 150 * scale) return p
    // On a catch at the wall he goes right up to its foot: the feet stay on the field side,
    // while the body and glove may stand against the wall. Otherwise the whole figure is kept clear.
    const slope = (cx - p.x) / Math.max(1, homeY - p.y)
    const gap = (dy: number) => {
      const x = p.x + slope * dy
      const rail = edge(x, 12 * size)
      if (wallHeight == null) return p.y + dy - rail - (jump ? 42 : 34) * size - 1
      return p.y + dy - rail - Math.max(9 * size, wallHeight * scale + 2 * size)
    }
    const ease = (wallHeight == null ? 12 : 3) * size
    if (gap(0) >= ease) return p
    let lo = -ease, hi = 110 * size
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2
      if (gap(mid) < 0) lo = mid
      else hi = mid
    }
    const dy = hi < ease ? (hi + ease) ** 2 / (4 * ease) : hi
    return { x: p.x + slope * dy, y: p.y + dy }
  }
  return { edge, place }
}

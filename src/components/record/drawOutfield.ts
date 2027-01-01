import { parkFor, type FencePost, fenceDistance } from "./ballparks.ts"

// Local coordinates are feet, with the plate at the origin. Keep one scale
// for all venues so that a short porch actually looks closer to the infield.
export function drawOutfield(ctx: CanvasRenderingContext2D, cx: number, homeY: number,
  scale: number, venue?: string, wallColor = "#3977ac", fence?: FencePost[]) {
  if (scale <= 0) return
  const park = parkFor(venue, fence)
  const heightAt = (d: number) => park?.fence?.findLast(p => p[0] <= d)?.[2] ?? park?.height ?? 7
  const point = (degrees: number, inset = 0) => {
    const a = degrees * Math.PI / 180
    const r = fenceDistance(a, park) - inset
    return { x: Math.sin(a) * r, y: -Math.cos(a) * r }
  }
  const left = point(-45), right = point(45)
  const edge = (inset: number, up: number, reverse = false) => {
    for (let i = -45; i <= 45; i++) {
      const p = point(reverse ? -i : i, inset)
      ctx.lineTo(p.x, p.y - up)
    }
  }
  ctx.save()
  ctx.translate(cx, homeY)
  ctx.scale(scale, scale)
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.moveTo(0, 0)
  edge(0, 0)
  ctx.closePath()
  ctx.fillStyle = "#19683e"
  ctx.fill()
  ctx.save()
  ctx.clip()
  // Alternating passes of the mower, kept faint under player labels.
  ctx.rotate(park?.fence ? Math.PI / 4 * (park.fence[0][1] % 4) : Math.PI / 4)
  ctx.fillStyle = "#cbffac0b"
  for (let x = -480; x < 480; x += 52) ctx.fillRect(x, -480, 26, 960)
  ctx.restore()

  ctx.beginPath()
  edge(0, 0)
  edge(15, 0, true)
  ctx.closePath()
  ctx.fillStyle = "#926043"
  ctx.fill()
  // Draw each panel up from its footprint. Join the cap at height changes.
  const bearings = park?.fence?.map(p => p[0]) ?? Array.from({ length: 91 }, (_, i) => i - 45)
  let roof = 0
  const cap = new Path2D()
  for (let i = 1; i < bearings.length; i++) {
    const a = point(bearings[i - 1]), b = point(bearings[i])
    const h = heightAt(bearings[i - 1])
    roof = Math.min(roof, a.y - h, b.y - h)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineTo(b.x, b.y - h)
    ctx.lineTo(a.x, a.y - h)
    ctx.closePath()
    ctx.fillStyle = venue === "Ravens Nest" && h >= 13 ? "#aa523b" : wallColor
    ctx.fill()
    ctx.fillStyle = "#061b3077"
    ctx.fill()
    if (h >= 12) {
      ctx.save()
      ctx.clip()
      ctx.fillStyle = "#ffffff2b"
      for (let x = a.x; x < b.x; x += 8) ctx.fillRect(x, -460, 0.7, 460)
      ctx.restore()
    }
    cap.lineTo(a.x, a.y - h)
    cap.lineTo(b.x, b.y - h)
  }
  ctx.strokeStyle = "#ffcf5a"
  ctx.lineWidth = 1.6
  ctx.stroke(cap)

  ctx.beginPath()
  ctx.moveTo(left.x, left.y)
  ctx.lineTo(0, 0)
  ctx.lineTo(right.x, right.y)
  ctx.strokeStyle = "#ffffffac"
  ctx.lineWidth = 1.25
  ctx.stroke()
  for (const p of [left, right]) {
    ctx.fillStyle = "#ffcc44"
    const pole = heightAt(p === left ? -45 : 45) + 22
    ctx.fillRect(p.x - 1.4, p.y - pole, 2.8, pole)
  }

  if (park && venue) {
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#e4edf4"
    ctx.font = "bold 11px system-ui"
    ctx.fillText(venue.toUpperCase(), 0, roof - 12)
    ctx.font = "bold 10px system-ui"
    // Keep the corner numbers just inside the foul poles.
    for (const angle of [-45, -25, 0, 25, 45]) {
      const p = point(angle)
      const distance = Math.round(Math.hypot(p.x, p.y))
      const x = p.x - (Math.abs(angle) === 45 ? Math.sign(angle) * 14 : 0)
      const y = angle ? p.y - Math.max(heightAt(angle), heightAt(angle - 0.01)) - 10 : p.y + 7
      ctx.fillStyle = "#091c2e"
      ctx.beginPath()
      ctx.roundRect(x - 13, y - 6.5, 26, 13, 3)
      ctx.fill()
      ctx.fillStyle = "#fff5d4"
      ctx.fillText(String(distance), x, y)
    }
  }
  ctx.restore()
}

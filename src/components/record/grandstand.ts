import { drawSponsorBoards } from "./sponsorBoards.ts"
import { drawStandSign } from "./venueSigns.ts"

type Spot = { x: number; y: number }
type Seat = Spot & { skin: string; shirt: string; phase: number }

// Coordinates are in field feet. Build the seating bowl once per canvas size.
export function drawGrandstand(ctx: CanvasRenderingContext2D, venue: string, color: string,
  point: (angle: number, inset?: number) => Spot, heightAt: (angle: number) => number, sponsors?: readonly (string | null)[]) {
  let seed = 1
  for (const c of venue) seed = Math.imul(seed, 31) + c.charCodeAt(0)
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const shirts = [color, color, color, "#e8ecdf", "#a6bfd3", "#325378", "#d96d56", "#233148", "#efc474"]
  const skins = ["#ffcda2", "#ce8962", "#9b5e45", "#edb284", "#74432f"]
  const fans: Seat[] = []
  const seat = (angle: number, depth: number) => {
    const p = point(angle, -depth)
    // Carry tall sections across the adjacent aisle, tapering the seating
    // deck instead of splitting a row at a sudden step in the wall.
    let rise = heightAt(angle)
    for (let i = 1; i <= 6; i++) {
      rise = Math.max(rise, Math.max(heightAt(Math.max(-45, angle - i)),
        heightAt(Math.min(45, angle + i))) - 4 * i)
    }
    return { x: p.x, y: p.y - rise - 4 }
  }
  const band = (near: number, far: number, fill: string) => {
    ctx.beginPath()
    for (const d of [near, far]) {
      for (let i = -45; i <= 45; i++) {
        const p = seat(d === near ? i : -i, d)
        ctx.lineTo(p.x, p.y)
      }
    }
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  ctx.beginPath()
  for (let i = -45; i <= 45; i++) {
    const p = seat(i, 49)
    ctx.lineTo(p.x, p.y)
  }
  for (let i = 45; i >= -45; i--) {
    const p = point(i)
    ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
  ctx.fillStyle = "#101f31"
  ctx.fill()
  band(47, 49, "#637888")
  band(42, 46, "#314658")
  for (let row = 5; row >= 0; row--) {
    const depth = 4 + row * 7
    band(depth - 1, depth + 1, "#30475b")
    for (let col = 0; col < 108; col++) {
      const angle = -45 + (col + (row % 2 ? 0.65 : 0.4)) * 90 / 108
      const p = seat(angle, depth)
      if (col % 12 === 0) {
        ctx.fillStyle = "#75818b"
        ctx.fillRect(p.x - 2, p.y - 1, 4, 1.6)
        continue
      }
      if (rand() < 0.11 || (row === 5 && Math.abs(heightAt(angle - 1) - heightAt(angle + 1)) > 9)) continue
      const x = p.x + rand() - 0.5, y = p.y - rand() * 1.4
      const shirt = shirts[Math.floor(rand() * shirts.length)]
      const skin = skins[Math.floor(rand() * skins.length)]
      ctx.fillStyle = shirt
      ctx.beginPath()
      ctx.roundRect(x - 2.35, y - 4, 4.7, 4.6, [2, 2, 0, 0])
      ctx.fill()
      ctx.fillStyle = skin
      ctx.beginPath()
      ctx.arc(x, y - 5, 1.65, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = rand() < 0.45 ? color : "#192333"
      ctx.beginPath()
      ctx.arc(x, y - 5.4, 1.8, Math.PI, Math.PI * 2)
      ctx.fill()
      if (rand() < 0.5) ctx.fillRect(x - 2, y - 5.7, 4, 0.65)
      if (rand() < 0.35) fans.push({ x, y, skin, shirt, phase: rand() * 6.28 })
    }
  }
  band(-3, 42, "#07152638")
  band(-4, 1, "#142a3c")
  band(0, 1, "#94a5ad")

  const clearOfAds = drawSponsorBoards(ctx, venue, seat, sponsors)
  const visible = drawStandSign(ctx, venue, color, seat, heightAt)
  return fans.filter(fan => clearOfAds(fan) && (!visible || visible(fan)))
}

export function waveArms(ctx: CanvasRenderingContext2D, fans: Seat[], ms: number, cheer: boolean) {
  ctx.lineWidth = 1.2
  ctx.lineCap = "round"
  for (const { x, y, phase, skin, shirt } of fans) {
    if (!cheer && phase > 1.1) continue
    const lift = Math.sin(ms * 0.009 + phase) * 1.4
    for (const side of [-1, 1]) {
      ctx.strokeStyle = shirt
      ctx.beginPath()
      ctx.moveTo(x + side * 1.5, y - 3)
      ctx.lineTo(x + side * 2.8, y - 4.5)
      ctx.stroke()
      ctx.strokeStyle = skin
      ctx.beginPath()
      ctx.moveTo(x + side * 2.8, y - 4.5)
      ctx.lineTo(x + side * 3.2 + lift * 0.4, y - 7 + lift)
      ctx.stroke()
    }
  }
}

type Spot = { x: number; y: number }
type Design =
  | { surface: "grass"; style: "wings" | "oval" | "waves" | "speed" | "script" | "crest"; x: number; depth: number; tilt: number }
  | { surface: "stand"; style: "bulbs" | "pennant" | "neon" | "classic" | "arch"; angle: number }
  | { surface: "wall"; from: number; to: number; fallback: number }

const designs: Record<string, Design> = {
  "Knights Field": { surface: "stand", style: "pennant", angle: -14 },
  "Queens Coliseum": { surface: "stand", style: "arch", angle: 0 },
  "Iron Yard": { surface: "wall", from: 25, to: 45, fallback: 21 },
  "Wolf Den": { surface: "stand", style: "neon", angle: 17 },
  "Eagle Park": { surface: "grass", style: "wings", x: 0, depth: 227, tilt: 0 },
  "Fox Field": { surface: "grass", style: "script", x: -83, depth: 218, tilt: -14 },
  "Ferals Field": { surface: "stand", style: "pennant", angle: 23 },
  "Iron Works": { surface: "wall", from: -45, to: -25, fallback: -23 },
  "Colonial Field": { surface: "grass", style: "oval", x: 0, depth: 238, tilt: 0 },
  "Canal Park": { surface: "grass", style: "waves", x: 78, depth: 224, tilt: 12 },
  "Fairmount Field": { surface: "stand", style: "classic", angle: -12 },
  "Stallions Field": { surface: "grass", style: "speed", x: -40, depth: 210, tilt: -7 },
  "Ravens Nest": { surface: "wall", from: -45, to: -25, fallback: -19 },
  "Capitol Park": { surface: "stand", style: "classic", angle: 0 },
  "Kings Yard": { surface: "grass", style: "crest", x: 55, depth: 227, tilt: 6 },
  "Cannon Field": { surface: "stand", style: "bulbs", angle: 10 },
  "Blaze Arena": { surface: "stand", style: "neon", angle: -17 },
  "Silver Spring Stadium": { surface: "stand", style: "bulbs", angle: 0 },
}

export function drawGrassMark(ctx: CanvasRenderingContext2D, venue: string) {
  const d = designs[venue]
  if (d?.surface !== "grass") return
  ctx.save()
  ctx.translate(d.x, -d.depth)
  ctx.rotate(d.tilt * Math.PI / 180)
  ctx.scale(1, 0.78)
  ctx.fillStyle = ctx.strokeStyle = "#e7f6bb"
  ctx.globalAlpha = 0.23
  ctx.lineWidth = 2
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "900 22px system-ui"
  let maxWidth = 152
  let title = venue.toUpperCase()
  switch (d.style) {
    case "wings":
      maxWidth = 132
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(side, 1)
        for (let i = 0; i < 3; i++) {
          const y = -10 + i * 8
          ctx.beginPath()
          ctx.moveTo(70, y)
          ctx.lineTo(103 - i * 8, y - 4)
          ctx.lineTo(96 - i * 8, y + 2)
          ctx.lineTo(70, y + 5)
          ctx.fill()
        }
        ctx.restore()
      }
      break
    case "oval":
      ctx.font = "bold 20px Georgia, serif"
      for (const r of [96, 101]) {
        ctx.beginPath()
        ctx.ellipse(0, 0, r, r - 67, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      break
    case "waves":
      ctx.font = "italic bold 24px Georgia, serif"
      for (const y of [16, 22]) {
        ctx.beginPath()
        for (let x = -72; x <= 72; x++) ctx.lineTo(x, y + 2.7 * Math.sin(x * Math.PI / 18))
        ctx.stroke()
      }
      break
    case "speed":
      ctx.transform(1, 0, -0.23, 1, 0, 0)
      for (const y of [-15, 13]) ctx.fillRect(y - 78, y, 156, 3)
      break
    case "script":
      title = venue
      ctx.font = "italic bold 32px Georgia, serif"
      ctx.beginPath()
      ctx.moveTo(-66, 23)
      ctx.quadraticCurveTo(0, 11, 72, 19)
      ctx.lineWidth = 4
      ctx.stroke()
      break
    case "crest":
      ctx.font = "bold 23px Georgia, serif"
      ctx.fill(new Path2D("M-20 -35 L-8 -25 L0 -40 L8 -25 L20 -35 L16 -17 L-16 -17 Z"))
      ctx.fillRect(-65, 16, 130, 2)
      break
  }
  ctx.fillText(title, 0, 1, maxWidth)
  ctx.restore()
}

// Paint the name directly on a deep panel. Older games with low walls
// use a steel sign above the same section instead.
export function drawWallMark(ctx: CanvasRenderingContext2D, venue: string, point: (d: number) => Spot,
  heightAt: (d: number) => number) {
  const d = designs[venue]
  if (d?.surface !== "wall" || heightAt(d.from) < 18) return
  const a = point(d.from), b = point(d.to), h = heightAt(d.from)
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const size = Math.min(15, (h - 3) * Math.cos(angle))
  ctx.save()
  ctx.translate((a.x + b.x) / 2, (a.y + b.y - h) / 2)
  ctx.rotate(angle)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = (venue === "Ravens Nest" ? "bold " + size + "px Georgia" : "1000 " + size + "px system-ui")
  ctx.fillStyle = "#fff5d9"
  ctx.fillText(venue.toUpperCase(), 0, 0, length - 28)
  for (const side of [-1, 1]) ctx.fillRect(side * (length / 2 - 9) - 1, -size / 3, 2, size * 2 / 3)
  ctx.restore()
}

/** The bearing of the venue's nameplate, when it sits in the seats. */
export function standSignAngle(venue: string) {
  const d = designs[venue]
  if (d?.surface === "grass") return null
  return d?.surface === "wall" ? d.fallback : d?.angle ?? 0
}

export function drawStandSign(ctx: CanvasRenderingContext2D, venue: string, color: string,
  seat: (angle: number, depth: number) => Spot, heightAt: (d: number) => number) {
  const d = designs[venue]
  if (d?.surface === "grass" || (d?.surface === "wall" && heightAt(d.from) >= 18)) return
  const style = d?.surface === "stand" ? d.style : "bulbs"
  const angle = d?.surface === "wall" ? d.fallback : d?.angle ?? 0
  const a = seat(angle - 7, 26), b = seat(angle + 7, 26)
  const p = seat(angle, 26)
  const tilt = angle === 0 ? 0 : Math.atan2(b.y - a.y, b.x - a.x)
  const classic = style === "classic" || style === "arch"
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(tilt)
  ctx.font = classic ? "bold 14px Georgia, serif" : "900 13px system-ui"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const title = venue.toUpperCase()
  const half = Math.min(91, ctx.measureText(title).width / 2 + 16)
  ctx.fillStyle = "#0c1826"
  for (const side of [-1, 1]) ctx.fillRect(side * (half - 11) - 2, 9, 4, 15)
  if (style === "pennant") {
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      ctx.translate(half - 6, 0)
      ctx.fillStyle = color
      ctx.fill(new Path2D("M0 -6H20L14 3L20 13H0Z"))
      ctx.restore()
    }
  }
  ctx.beginPath()
  if (style === "arch") {
    ctx.moveTo(-half, 11)
    ctx.lineTo(-half, -7)
    ctx.quadraticCurveTo(0, -26, half, -7)
    ctx.lineTo(half, 11)
    ctx.closePath()
  } else {
    ctx.roundRect(-half, -11, 2 * half, 22, style === "neon" ? 10 : 2)
  }
  ctx.fillStyle = classic ? "#fff1ce" : "#0c1927"
  ctx.fill()
  ctx.strokeStyle = "#09131e"
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = color
  if (style === "neon") {
    ctx.shadowBlur = 7
    ctx.shadowColor = color
  }
  ctx.stroke()
  if (style === "bulbs") {
    ctx.fillStyle = "#fff2b6"
    for (const x of [-half + 5, half - 5]) {
      for (const y of [-5, 0, 5]) ctx.fillRect(x - 1, y - 1, 2, 2)
    }
  }
  ctx.fillStyle = classic ? "#182437" : "#fff9e4"
  ctx.fillText(title, 0, style === "arch" ? -1 : 0, half * 2 - 22)
  ctx.restore()
  // Don't animate arms over the sign or its ribbon tails.
  return (fan: Spot) => {
    const dx = fan.x - p.x, dy = fan.y - 4 - p.y
    return Math.abs(dx * Math.cos(tilt) + dy * Math.sin(tilt)) > half + 19 ||
      Math.abs(dy * Math.cos(tilt) - dx * Math.sin(tilt)) > 22
  }
}

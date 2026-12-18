/** A fielder faces local +x. Times are milliseconds relative to possession and release. */
export function drawFielder(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  face: number, stride: number, sinceCatch: number, sinceThrow: number,
  kind: "ground" | "fly" | "throw", jersey: string, cap: string, trim: string,
) {
  const ramp = (v: number) => Math.min(1, Math.max(0, v))
  const reach = ramp(1 + sinceCatch / 240) * ramp(1 - sinceCatch / 95)
  const wind = ramp(1 + sinceThrow / 100) * ramp(-sinceThrow / 55)
  const release = ramp(1 + sinceThrow / 55) * ramp(1 - sinceThrow / 150)
  const follow = ramp(sinceThrow / 150) * ramp(1 - (sinceThrow - 150) / 260)
  const low = kind === "ground" ? reach : 0
  const lift = kind === "fly" ? reach : 0
  const hip = -10 + low * 4 - lift - Math.abs(stride)
  const shoulder = 1 + low * 3 + release * 2 + follow * 4 - wind * 2
  const top = hip - 8 + low * 3 + follow * 2
  const spread = 4 + low * 3 + (wind + release + follow) * 2
  const gloveX = shoulder + 5 + reach * 3 - 4 * (release + follow)
  const gloveY = top + 5 + low * 4 - lift * 15 - wind * 6
  const handX = shoulder - 5 - wind * 4 + release * 15 + follow * 10 + low * 9
  const handY = top + 5 - wind * 12 - release * 16 + follow * 4 + low
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(face * size, size)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  const ink = "#101d2d"
  const skin = "#f3bd8f"
  const limb = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, width: number, color: string) => {
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.lineTo(cx, cy)
    ctx.lineWidth = width + 1.5
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2)
  ctx.fillStyle = "#07162c55"
  ctx.fill()
  limb(-2, hip, -spread + 2 + stride * 3, hip / 2, -spread + stride * 5, -Math.max(0, -stride) * 4 - follow * 3, 3, "#e2e8f0")
  limb(2, hip, spread + 1 - stride * 3, hip / 2, spread - stride * 5, -Math.max(0, stride) * 4, 3, "#e2e8f0")
  limb(0, hip, shoulder / 2, (hip + top) / 2, shoulder, top, 8, jersey)
  ctx.fillStyle = trim
  ctx.fillRect(-3, hip - 1, 6, 1.5)
  limb(shoulder + 2, top, gloveX - 2, (top + gloveY) / 2 + 1, gloveX, gloveY, 2.6, skin)
  ctx.beginPath()
  ctx.ellipse(gloveX, gloveY, 3.6, 4, -0.5, 0, Math.PI * 2)
  ctx.fillStyle = "#bf7738"
  ctx.fill()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = ink
  ctx.stroke()
  const head = shoulder + 1
  ctx.beginPath()
  ctx.arc(head, top - 6, 4.3, 0, Math.PI * 2)
  ctx.fillStyle = skin
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(head, top - 6, 4.6, Math.PI, 2 * Math.PI)
  ctx.lineTo(head + 7, top - 5)
  ctx.closePath()
  ctx.fillStyle = cap
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = trim
  ctx.fillRect(head, top - 9, 2, 2)
  limb(shoulder - 3, top, shoulder - 6 + release * 10 + follow * 8, top + 3 - wind * 5 - release * 12, handX, handY, 2.6, skin)
  if (sinceCatch >= 0 && sinceThrow < 0) {
    const transfer = ramp(1 + sinceThrow / 140)
    ctx.beginPath()
    ctx.arc(gloveX + (handX - gloveX) * transfer, gloveY + (handY - gloveY) * transfer, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = "#fff49d"
    ctx.fill()
  }
  ctx.restore()
}

import { standSignAngle } from "./venueSigns.ts"
// Fictional in-world advertisers. Marks use a 12 × 12 grid.
type Brand = {
  name: string
  panel: string
  ink: string
  accent: string
  font: string
  style?: "frame" | "stripe" | "right" | "split"
  mark: string
}

export const brands = {
  volt: { name: "KIVOLT", panel: "#192032", ink: "#f7fafc", accent: "#d6ff3b", font: "italic 1000 11px system-ui",
    mark: "M6 0H12L7 5H11L1 12L5 7H1Z" },
  bay: { name: "Baymint", panel: "#007b77", ink: "#ffffff", accent: "#97ffcf", font: "bold 12px Georgia, serif",
    mark: "M0 1Q6 1 6 8Q6 1 12 1Q12 8 7 9V12H5V9Q0 8 0 1" },
  pine: { name: "PINEARC", panel: "#ffefcf", ink: "#15423a", accent: "#197054", font: "900 10px system-ui",
    mark: "M6 0L11 6H9L12 10H7V12H5V10H0L3 6H1Z" },
  pop: { name: "PipPop", panel: "#be2449", ink: "#fff6df", accent: "#ffca64", font: "italic 900 12px system-ui",
    mark: "M0 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M6 3a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" },
  rail: { name: "AXLE 9", panel: "#f8ad31", ink: "#171f2d", accent: "#171f2d", font: "italic 1000 11px system-ui",
    mark: "M0 2H4L7 6L4 10H0L3 6ZM5 2H9L12 6L9 10H5L8 6Z" },
  air: { name: "NOVAIR", panel: "#153e91", ink: "#ffffff", accent: "#6fe5ff", font: "italic 800 11px system-ui",
    mark: "M0 2H12L7 11H5L8 5H3ZM2 6H7L5 9Z" },
  tide: { name: "TIDELY", panel: "#80e2ee", ink: "#102e4d", accent: "#126195", font: "900 11px system-ui",
    mark: "M0 4Q3 1 6 3T12 2V5Q9 8 6 6T0 7ZM0 9Q3 6 6 8T12 7V10Q9 13 6 11T0 12Z" },
  cafe: { name: "Roamba", panel: "#602f32", ink: "#fff1d6", accent: "#ffc181", font: "italic bold 12px Georgia, serif",
    mark: "M0 4H9V5H12V8H9Q8 11 5 11Q0 11 0 4M2 0H4V3H2ZM6 0H8V3H6Z" },
  star: { name: "ASTRIO", panel: "#4c298d", ink: "#fff", accent: "#ffc5fd", font: "800 11px system-ui",
    mark: "M6 0L8 4L12 6L8 8L6 12L4 8L0 6L4 4Z" },
  grain: { name: "Goldhill", panel: "#ffe695", ink: "#512918", accent: "#bf541f", font: "bold 12px Georgia, serif",
    mark: "M1 6A5 5 0 0 1 11 6ZM0 7H12V9H0ZM2 10H10V11H2Z" },
  peak: { name: "RIDGEX", panel: "#ebf1f6", ink: "#1b2945", accent: "#cf3a2d", font: "italic 1000 11px system-ui",
    mark: "M0 10L5 1L8 6L10 3L12 10H9L8 8L6 10L5 6L3 10Z" },
  loop: { name: "LOOPLY", panel: "#ef6741", ink: "#201d32", accent: "#fff9de", font: "900 10px system-ui",
    mark: "M0 6a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M3 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" },
  metrova: { name: "Metrova", panel: "#742344", ink: "#fff4dd", accent: "#ffb05b", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M0 11V3L3 0H9L12 3V11H8V5H4V11Z" },
  riveton: { name: "RIVETON", panel: "#283c52", ink: "#ffffff", accent: "#f27e4a", font: "1000 11px system-ui",
    style: "split", mark: "M3 0H9L12 6L9 12H3L0 6ZM6 3L3 6L6 9L9 6Z" },
  howlr: { name: "Howlr", panel: "#fbe250", ink: "#161b30", accent: "#171b2e", font: "italic 1000 11px system-ui",
    style: "right", mark: "M0 1L4 4H8L12 1L10 9L6 12L2 9ZM2 5L5 7H3ZM10 5L7 7H9Z" },
  skyzip: { name: "SKYZIP", panel: "#075ca7", ink: "#fffcff", accent: "#b0f1ff", font: "italic 1000 11px system-ui",
    style: "stripe", mark: "M0 6L12 0L8 12L5 8L9 4L4 7Z" },
  citruna: { name: "Citruna", panel: "#ffd079", ink: "#45233e", accent: "#97380a", font: "italic bold 13px Georgia, serif",
    style: "right", mark: "M0 6A6 6 0 0 0 12 6ZM4 0Q10 0 8 5Q4 5 4 0" },
  trakko: { name: "TRAKKO", panel: "#1c1725", ink: "#fff7da", accent: "#ff7632", font: "1000 11px system-ui",
    style: "split", mark: "M1 0H4V8H1ZM5 4H8V12H5ZM9 0H12V8H9Z" },
  finfizz: { name: "FinFizz", panel: "#0473a2", ink: "#ffffff", accent: "#ffd45c", font: "900 11px system-ui",
    style: "right", mark: "M0 6Q4 0 9 5L12 2V10L9 7Q4 12 0 6ZM3 5H5V7H3Z" },
  wharfly: { name: "Wharfly", panel: "#f5ede4", ink: "#123d56", accent: "#147882", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M5 0H7V7H10L6 12L2 7H5ZM0 3H12V5H0Z" },
  brassix: { name: "BRASSIX", panel: "#f1bb58", ink: "#241e21", accent: "#623519", font: "bold 12px monospace",
    style: "stripe", mark: "M0 0H12V3H8V9H12V12H0V9H4V3H0Z" },
  kilnco: { name: "KilnCo", panel: "#892b1e", ink: "#fff1ce", accent: "#ffad48", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M6 0Q13 8 9 11Q5 14 2 10Q0 7 2 4L4 7ZM6 6L4 10H8Z" },
  torqen: { name: "TORQEN", panel: "#132831", ink: "#ffffff", accent: "#54d5d1", font: "italic 1000 11px system-ui",
    style: "split", mark: "M0 10A6 6 0 1 1 12 10H9A3 3 0 1 0 3 10ZM4 12L9 5L7 12Z" },
  elmwick: { name: "Elmwick", panel: "#143e33", ink: "#fdf0c4", accent: "#f5ca72", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M5 12V9Q0 10 0 5Q0 3 3 3Q6 -3 9 3Q12 3 12 5Q12 10 7 9V12Z" },
  pennlo: { name: "Pennlo", panel: "#fde3be", ink: "#542040", accent: "#992f44", font: "italic bold 13px Georgia, serif",
    style: "stripe", mark: "M1 11L4 3L12 0L9 8L3 12L7 6L5 5Z" },
  lockrun: { name: "Lockrun", panel: "#153c70", ink: "#f7fafb", accent: "#70d6ff", font: "italic 1000 11px system-ui",
    style: "right", mark: "M0 0H3V9H12V12H0ZM5 0H8V4H12V7H5Z" },
  oarwell: { name: "Oarwell", panel: "#b6eddd", ink: "#143844", accent: "#087687", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M0 0H4L5 3L12 10L10 12L3 5L0 4ZM12 0V4L9 5L7 3L8 0ZM0 10L3 7L5 9L2 12Z" },
  drifta: { name: "DRIFTA", panel: "#eb6135", ink: "#22182a", accent: "#fff7d1", font: "1000 11px system-ui",
    style: "split", mark: "M0 2H12L9 5H0ZM0 7H8L5 10H0Z" },
  peakora: { name: "Peakora", panel: "#543663", ink: "#fbf6f0", accent: "#f8b2db", font: "900 11px system-ui",
    style: "stripe", mark: "M0 11L5 0L12 11H9L5 5L3 11Z" },
  rosellea: { name: "Rosellea", panel: "#f9d3ec", ink: "#67194d", accent: "#b51e5f", font: "italic bold 13px Georgia, serif",
    style: "right", mark: "M6 0Q10 0 9 4Q14 5 10 9Q8 14 6 10Q3 14 2 9Q-2 6 3 4Q2 0 6 0ZM4 6L6 8L8 6L6 4Z" },
  casken: { name: "CASKEN", panel: "#341e19", ink: "#ffedca", accent: "#d4985c", font: "bold 12px monospace",
    style: "frame", mark: "M2 0H10Q13 6 10 12H2Q-1 6 2 0ZM2 3V4H10V3ZM2 8V9H10V8Z" },
  gallix: { name: "Gallix", panel: "#203a69", ink: "#ffffff", accent: "#f4994e", font: "italic 1000 11px system-ui",
    style: "stripe", mark: "M0 12L3 5L1 3L7 0L12 5L10 8L6 6L5 12Z" },
  hayloft: { name: "Hayloft", panel: "#ffdd85", ink: "#4c2519", accent: "#9a3f22", font: "bold 12px Georgia, serif",
    style: "right", mark: "M0 5L6 0L12 5V12H8V7H4V12H0ZM5 3H7V5H5Z" },
  vexaro: { name: "VEXARO", panel: "#482395", ink: "#f8fcff", accent: "#8dfacc", font: "1000 11px system-ui",
    style: "split", mark: "M0 0H4L6 6L8 0H12L6 12Z" },
  lapline: { name: "Lapline", panel: "#f2f2eb", ink: "#1d2439", accent: "#cc2b44", font: "italic 1000 11px system-ui",
    style: "right", mark: "M0 0H4V4H0ZM8 0H12V4H8ZM4 4H8V8H4ZM0 8H4V12H0ZM8 8H12V12H8Z" },
  inkwell: { name: "Inkwell", panel: "#29213a", ink: "#fff3e4", accent: "#caacf8", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M0 0L12 3L8 11L3 12L6 6L5 5L1 9Z" },
  niteon: { name: "NITEON", panel: "#091c33", ink: "#d0ffff", accent: "#29eae4", font: "1000 11px system-ui",
    style: "stripe", mark: "M9 0A6 6 0 1 0 12 9A6 6 0 0 1 9 0" },
  bramble: { name: "Bramble", panel: "#9e204e", ink: "#fff0c8", accent: "#f8b4cf", font: "italic bold 13px Georgia, serif",
    style: "right", mark: "M0 4H12L9 10L6 12L3 10ZM6 3Q1 4 1 0Q5 0 6 3Q7 0 11 0Q11 4 6 3" },
  unionary: { name: "Unionary", panel: "#fffae1", ink: "#172654", accent: "#a7353e", font: "bold 12px Georgia, serif",
    style: "frame", mark: "M0 4L6 0L12 4ZM1 5H3V9H1ZM5 5H7V9H5ZM9 5H11V9H9ZM0 10H12V12H0Z" },
  blocway: { name: "BLOCWAY", panel: "#1b315c", ink: "#fcf5e2", accent: "#e54d5c", font: "bold 12px monospace",
    style: "split", mark: "M0 4H3V12H0ZM4 0H8V12H4ZM9 6H12V12H9Z" },
  regalio: { name: "Regalio", panel: "#4e2163", ink: "#ffeeb5", accent: "#ffce53", font: "bold 12px Georgia, serif",
    style: "stripe", mark: "M0 2L4 5L6 0L8 5L12 2L10 9H2ZM2 10H10V12H2Z" },
  meloon: { name: "Meloon", panel: "#d9f583", ink: "#152f2d", accent: "#17734d", font: "900 11px system-ui",
    style: "right", mark: "M0 6A6 6 0 0 0 12 6H10A4 4 0 0 1 2 6ZM2 4L4 1L5 4ZM7 4L9 1L10 4Z" },
  swivix: { name: "SWIVIX", panel: "#116655", ink: "#f7ffef", accent: "#a5f243", font: "italic 1000 11px system-ui",
    style: "split", mark: "M0 0H12L5 5H0L5 2H0ZM12 12H0L7 7H12L7 10H12Z" },
  ducana: { name: "Ducana", panel: "#b32727", ink: "#fff2d3", accent: "#fbc163", font: "italic bold 13px Georgia, serif",
    style: "frame", mark: "M0 6Q1 3 5 4Q7 0 12 1Q12 10 0 11ZM4 8H7L10 4Z" },
  rangel: { name: "RANGEL", panel: "#242d31", ink: "#ffffe6", accent: "#fa9852", font: "bold 12px monospace",
    style: "right", mark: "M0 5H3V7H0ZM9 5H12V7H9ZM5 0H7V3H5ZM5 9H7V12H5ZM6 3L9 6L6 9L3 6Z" },
  boltport: { name: "Boltport", panel: "#127bb0", ink: "#ffffff", accent: "#f9ec91", font: "900 11px system-ui",
    style: "stripe", mark: "M0 2H12V5H8V10H4V5H0ZM1 11H11V12H1Z" },
  roarbit: { name: "Roarbit", panel: "#e74834", ink: "#201422", accent: "#fff1e5", font: "1000 11px system-ui",
    style: "split", mark: "M0 4H3L8 0V12L3 8H0ZM10 2Q14 6 10 10L9 8Q11 6 9 4Z" },
  flareonix: { name: "Flareonix", panel: "#1d1837", ink: "#ffffff", accent: "#ff6865", font: "italic 1000 11px system-ui",
    style: "stripe", mark: "M0 7L5 2L4 6L11 0L8 7L12 5L6 12H1L5 7Z" },
  zestivo: { name: "Zestivo", panel: "#ffa635", ink: "#391c33", accent: "#8a222a", font: "italic bold 13px Georgia, serif",
    style: "right", mark: "M0 12L0 7Q0 1 10 1L12 3Q11 12 3 12ZM3 8L7 4L8 5L4 9Z" },
  embera: { name: "EMBERA", panel: "#881730", ink: "#ffeeda", accent: "#ffe063", font: "1000 11px system-ui",
    style: "frame", mark: "M6 0L12 8L6 12L0 8ZM6 5L4 8L6 10L8 8Z" },
  frostlyn: { name: "Frostlyn", panel: "#c9efff", ink: "#183562", accent: "#2260a6", font: "bold 12px Georgia, serif",
    style: "stripe", mark: "M5 0H7V4L11 2L12 4L8 6L12 8L11 10L7 8V12H5V8L1 10L0 8L4 6L0 4L1 2L5 4Z" },
  glinta: { name: "GLINTA", panel: "#39435f", ink: "#f6fbff", accent: "#c5bbff", font: "bold 12px monospace",
    style: "split", mark: "M0 0H8L4 4H0ZM4 6L12 0V6L4 12ZM0 8L3 5V12H0Z" },
  mistmere: { name: "Mistmere", panel: "#005367", ink: "#f6f9e7", accent: "#87f3f0", font: "italic bold 13px Georgia, serif",
    style: "right", mark: "M0 3H9V5H0ZM3 7H12V9H3ZM5 0H12V2H5ZM0 10H7V12H0Z" },
  // Waiting for a board: they move in when another company walks away
  quillby: { name: "Quillby", panel: "#f3ead2", ink: "#2d2442", accent: "#a2542c", font: "italic bold 13px Georgia, serif",
    mark: "M12 0Q4 1 2 9L0 12L3 10Q11 9 12 0Z" },
  saltwick: { name: "SALTWICK", panel: "#1d4f63", ink: "#f4fbff", accent: "#ffd8a1", font: "900 10px system-ui",
    style: "frame", mark: "M6 0L9 4H7V9H10L6 12L2 9H5V4H3Z" },
  cobaltine: { name: "Cobaltine", panel: "#2447b8", ink: "#ffffff", accent: "#ffcf4a", font: "bold 11px system-ui",
    style: "split", mark: "M6 0L12 3V9L6 12L0 9V3ZM6 4L3 6L6 8L9 6Z" },
  orchardly: { name: "Orchardly", panel: "#3f6b2a", ink: "#fffbe8", accent: "#ffb45e", font: "bold 12px Georgia, serif",
    style: "right", mark: "M1 7a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M5 0H7L6 2H5Z" },
  zephyra: { name: "ZEPHYRA", panel: "#e9f6f4", ink: "#14515c", accent: "#1f8f99", font: "italic 900 11px system-ui",
    style: "stripe", mark: "M0 2H9Q12 2 12 4H3V5H0ZM2 7H12Q12 10 9 10H6V8H2Z" },
  hearthen: { name: "Hearthen", panel: "#4a2320", ink: "#ffedd8", accent: "#ff9b54", font: "800 11px system-ui",
    mark: "M6 0L12 5H10V12H2V5H0ZM6 5Q3 9 6 11Q9 9 6 5Z" },
  kestrelane: { name: "Kestrelane", panel: "#233a2f", ink: "#f2f7ec", accent: "#d9b45a", font: "bold 11px Georgia, serif",
    style: "frame", mark: "M6 0L12 2V7Q11 11 6 12Q1 11 0 7V2Z" },
  sudsora: { name: "SUDSORA", panel: "#eef4ff", ink: "#223a7a", accent: "#4f86e8", font: "900 11px system-ui",
    mark: "M0 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M7 3a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0" },
  pivotly: { name: "Pivotly", panel: "#241c4f", ink: "#ffffff", accent: "#5cf0b0", font: "800 12px system-ui",
    style: "split", mark: "M1 11V1L11 6Z" },
  larkspin: { name: "Larkspin", panel: "#ffd84d", ink: "#402a12", accent: "#c8401f", font: "italic 900 12px system-ui",
    style: "right", mark: "M6 0L8 5L12 6L8 7L6 12L5 7L0 6L5 5Z" },
  granitel: { name: "GRANITEL", panel: "#3c4148", ink: "#ffffff", accent: "#ff8a3d", font: "900 10px system-ui",
    style: "stripe", mark: "M0 12V8H3V12ZM4 12V4H7V12ZM8 12V0H11V12Z" },
  dawnmere: { name: "Dawnmere", panel: "#fdf3e7", ink: "#6b2f3a", accent: "#e8874a", font: "bold 12px Georgia, serif",
    mark: "M0 9a6 6 0 0 1 12 0ZM0 10H12V12H0Z" },
} satisfies Record<string, Brand>

// Center bearing from home plate and depth into the seating tier in feet.
// Keep each venue's nameplate and the center-field sightline clear.
type Board = [brand: keyof typeof brands, angle: number, depth: number]
export const placements: Record<string, Board[]> = {
  "Knights Field": [["star", -35, 20], ["air", 12, 18], ["pop", 28, 29]],
  "Queens Coliseum": [["bay", -26, 20], ["metrova", 25, 20]],
  "Iron Yard": [["rail", -32, 28], ["riveton", -15, 16], ["volt", 37, 19]],
  "Wolf Den": [["howlr", -34, 18], ["peak", -12, 24]],
  "Eagle Park": [["loop", -32, 25], ["skyzip", -10, 18], ["citruna", 11, 18], ["trakko", 33, 25]],
  "Fox Field": [["cafe", -30, 21], ["grain", 12, 25], ["pine", 30, 16]],
  "Ferals Field": [["finfizz", -28, 18], ["wharfly", -11, 28], ["tide", 8, 18]],
  "Iron Works": [["brassix", -9, 22], ["kilnco", 12, 18], ["torqen", 32, 26]],
  "Colonial Field": [["elmwick", -18, 24], ["pennlo", 18, 24]],
  "Canal Park": [["lockrun", -32, 17], ["oarwell", -12, 25], ["drifta", 34, 17]],
  "Fairmount Field": [["peakora", -34, 17], ["rosellea", 12, 27], ["casken", 32, 17]],
  "Stallions Field": [["gallix", -33, 20], ["hayloft", -10, 23], ["vexaro", 10, 23], ["lapline", 34, 20]],
  "Ravens Nest": [["inkwell", -3, 22], ["niteon", 16, 17], ["bramble", 33, 24]],
  "Capitol Park": [["unionary", -31, 20], ["blocway", 30, 20]],
  "Kings Yard": [["regalio", -31, 20], ["meloon", -11, 25], ["swivix", 15, 19], ["ducana", 34, 23]],
  "Cannon Field": [["rangel", -30, 19], ["boltport", -10, 25], ["roarbit", 30, 19]],
  "Blaze Arena": [["flareonix", -36, 20], ["zestivo", 9, 17], ["embera", 30, 24]],
  "Silver Spring Stadium": [["frostlyn", -32, 19], ["glinta", 22, 25], ["mistmere", 36, 16]],
}

/** Room for one more board, clear of the others and of the venue's nameplate. */
export function extraSpot(venue: string): { angle: number; depth: number } | undefined {
  const sign = standSignAngle(venue)
  const room = (angle: number) => Math.min(
    ...(placements[venue] ?? []).map(([, taken]) => Math.abs(angle - taken)),
    sign === null ? 90 : Math.abs(angle - sign) - 7)
  const angle = Array.from({ length: 77 }, (_, i) => i - 38).sort((a, b) => room(b) - room(a))[0]
  // A row or two higher than most, so it doesn't butt against a neighbor
  return room(angle) >= 10 ? { angle, depth: 33 } : undefined
}

/** The companies that joined after the first batch of newcomers. */
export const LATER_BRANDS: string[] = ["kestrelane", "sudsora", "pivotly", "larkspin", "granitel", "dawnmere"]

type Spot = { x: number; y: number }

export function drawSponsorPanel(ctx: CanvasRenderingContext2D, brand: Brand) {
  ctx.save()
  ctx.fillStyle = "#0a1726"
  ctx.fillRect(-36, -9, 72, 19)
  ctx.fillStyle = brand.panel
  ctx.fillRect(-35, -8, 70, 16)
  ctx.fillStyle = "#ffffff45"
  ctx.fillRect(-35, -8, 70, 0.8)
  ctx.fillStyle = brand.accent
  if (brand.style === "frame") {
    ctx.lineWidth = 0.65
    ctx.strokeStyle = brand.accent
    ctx.strokeRect(-33.5, -6.5, 67, 13)
  } else if (brand.style === "split") {
    ctx.fill(new Path2D("M-35 -8H-14L-18 8H-35Z"))
  } else if (brand.style === "stripe") {
    ctx.fillRect(-35, 6, 70, 2)
  }
  const right = brand.style === "right"
  const framed = brand.style === "frame"
  ctx.fillStyle = brand.ink
  ctx.font = brand.font
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const split = brand.style === "split"
  ctx.fillText(brand.name, right ? -8 : split ? 10 : 8, brand.style === "stripe" ? -0.5 : 0.5,
    split ? 43 : framed ? 45 : 48)
  const stripe = brand.style === "stripe"
  ctx.translate(right ? 19 : -31, framed ? -5 : -6)
  if (framed || stripe) ctx.scale(0.83, 0.83)
  ctx.fillStyle = brand.style === "split" ? brand.panel : brand.accent
  ctx.fill(new Path2D(brand.mark), "evenodd")
  ctx.restore()
}

export function drawSponsorBoards(ctx: CanvasRenderingContext2D, venue: string,
  seat: (angle: number, depth: number) => Spot,
  holders?: readonly (string | null)[]) {
  // `holders` names who has each spot this season; without it, the original tenants
  const slots: [string | null, number, number][] = [...placements[venue] ?? []]
  const extra = extraSpot(venue)
  if (extra && holders && holders.length > slots.length) slots.push([null, extra.angle, extra.depth])
  const boards = slots.flatMap(([first, angle, depth], i) => {
    const key = holders ? holders[i] as keyof typeof brands | null : first as keyof typeof brands | null
    return key ? [{ brand: brands[key], angle, depth }] : []
  })
  const panels = boards.map(({ brand, angle, depth }) => {
    const a = seat(angle - 4, depth), b = seat(angle + 4, depth)
    const center = seat(angle, depth)
    const tilt = Math.atan2(b.y - a.y, b.x - a.x)
    ctx.save()
    ctx.translate(center.x, center.y)
    ctx.rotate(tilt)
    drawSponsorPanel(ctx, brand)
    ctx.restore()
    return { center, cos: Math.cos(tilt), sin: Math.sin(tilt) }
  })
  // The animated crowd is composited over the cached stadium.
  return (fan: Spot) => panels.every(({ center, cos, sin }) => {
    const dx = fan.x - center.x, dy = fan.y - 4 - center.y
    return Math.abs(dx * cos + dy * sin) > 42 || Math.abs(dy * cos - dx * sin) > 16
  })
}

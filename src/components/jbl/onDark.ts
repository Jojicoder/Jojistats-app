// Some team colours (navy, brown, near-black away sets) vanish on the black
// panels over the live field. Lighten those just enough to read, keeping the hue.
const MIN_LUMINANCE = 0.35

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function onDark(hex: string) {
  let rgb = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  while (luminance(rgb) < MIN_LUMINANCE) rgb = rgb.map((c) => Math.ceil(c + (255 - c) * 0.1))
  return `rgb(${rgb.join(", ")})`
}

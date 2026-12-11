// WCAG 2.2 contrast for the token tests (R-A11Y-2, R-MODE-4).

export type Rgb = [number, number, number]

/** "#073b4c" or "#fff" as red, green and blue from 0 to 255. */
export function hex(value: string): Rgb {
  const digits = value.replace('#', '')
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`Not a hex color: ${value}`)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb
}

function linear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** The contrast ratio between two colors, from 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** `color-mix(in srgb, color share, base)`, with share from 0 to 1. */
export function mix(color: Rgb, share: number, base: Rgb): Rgb {
  return color.map((c, i) => Math.round(c * share + base[i] * (1 - share))) as Rgb
}

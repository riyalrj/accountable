import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrast, hex, mix, type Rgb } from './test/contrast'

// The color tokens in styles.css against docs/spec.md section 3.8, and the
// contrast they give in both modes (R-MODE-4, R-A11Y-2, decisions 12 and 13).

const css = readFileSync(join(import.meta.dirname, 'styles.css'), 'utf8')

/** The `--name: value;` pairs inside the block that starts with `opening`. */
function block(opening: string): Map<string, string> {
  const start = css.indexOf(opening)
  if (start < 0) throw new Error(`No ${opening} block in styles.css`)
  const end = css.indexOf('\n}', start)
  const body = css.slice(start + opening.length, end).replace(/\/\*[\s\S]*?\*\//g, '')
  return new Map([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const LIGHT = block('@theme static {')
const DARK = block("[data-theme='dark'] {")
type Mode = 'light' | 'dark'

/** A token's value in a mode: the dark block falls back to the light one. */
function token(name: string, mode: Mode): string {
  const value = (mode === 'dark' ? DARK.get(name) : undefined) ?? LIGHT.get(name)
  if (value === undefined) throw new Error(`No --${name} token`)
  return value
}

function color(name: string, mode: Mode): Rgb {
  return hex(token(`color-${name}`, mode))
}

/** Spec 3.8 and Plan decision 4: each token's light and dark value. */
const SPEC: Record<string, [string, string]> = {
  'color-page': ['#f0f4f5', '#04232e'],
  'color-panel': ['#ffffff', '#000000'],
  'color-raised': ['#ffffff', '#0c3341'],
  'color-band': ['#073b4c', '#073b4c'],
  'color-hover': ['#e3eaec', '#0e3a49'],
  'color-overlay': ['rgb(7 59 76 / 0.45)', 'rgb(7 59 76 / 0.85)'],
  'color-ink': ['#073b4c', '#cdd8db'],
  'color-ink-muted': ['#52707a', '#94abb2'],
  'color-mist': ['#cdd8db', '#cdd8db'],
  'color-white': ['#ffffff', '#ffffff'],
  'color-on-accent': ['#073b4c', '#073b4c'],
  'color-control': ['#7a949c', '#7a949c'],
  'color-focus': ['#0f7799', '#06d6a0'],
  'color-sea-green': ['#06d6a0', '#06d6a0'],
  'color-marigold': ['#ffc145', '#ffc145'],
  'color-coral': ['#f78c6b', '#f78c6b'],
  'color-cerulean': ['#118ab2', '#118ab2'],
  'color-raspberry': ['#ef476f', '#ef476f'],
  'color-cerulean-strong': ['#0f7799', '#0f7799'],
  'color-raspberry-strong': ['#c43a5b', '#c43a5b'],
  'color-sea-green-hover': ['#05c493', '#05c493'],
  'color-raspberry-hover': ['#ad3150', '#ad3150'],
  'color-sea-green-text': ['#047d5e', '#51e2bd'],
  'color-marigold-text': ['#8a6825', '#ffd47d'],
  'color-coral-text': ['#a15b46', '#f9af97'],
  'color-cerulean-text': ['#0f7799', '#64b3cd'],
  'color-raspberry-text': ['#c43a5b', '#f587a1'],
  'color-band-wash': ['rgb(255 255 255 / 0.1)', 'rgb(255 255 255 / 0.1)'],
  'color-band-wash-hover': ['rgb(255 255 255 / 0.18)', 'rgb(255 255 255 / 0.18)'],
  'color-band-track': ['rgb(255 255 255 / 0.15)', 'rgb(255 255 255 / 0.15)'],
  'color-grid': ['#e3eaec', '#173540'],
  'color-track': ['#e6ecee', '#173540'],
  'color-cursor': ['#cdd8db', '#52707a'],
  'color-chart-hover': ['rgb(7 59 76 / 0.04)', 'rgb(205 216 219 / 0.06)'],
  'color-stage-new': ['#06d6a0', '#06d6a0'],
  'color-on-stage-new': ['#073b4c', '#073b4c'],
  'color-stage-qualified': ['#ffc145', '#ffc145'],
  'color-on-stage-qualified': ['#073b4c', '#073b4c'],
  'color-stage-proposal': ['#f78c6b', '#f78c6b'],
  'color-on-stage-proposal': ['#073b4c', '#073b4c'],
  'color-stage-negotiation': ['#118ab2', '#118ab2'],
  'color-on-stage-negotiation': ['#ffffff', '#ffffff'],
  'color-stage-won': ['#073b4c', '#cdd8db'],
  'color-on-stage-won': ['#ffffff', '#073b4c'],
  'color-stage-lost': ['#cdd8db', '#52707a'],
  'color-on-stage-lost': ['#073b4c', '#ffffff'],
  'tint-tag': ['15%', '25%'],
  'tint-icon': ['22%', '30%'],
}

const STAGE_KEYS = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
const STATUS_COLORS = ['coral', 'marigold', 'sea-green']
const TEXT = ['sea-green-text', 'marigold-text', 'coral-text', 'cerulean-text', 'raspberry-text']
const MODES: Mode[] = ['light', 'dark']

describe('the color tokens', () => {
  it('have the light and dark values in spec 3.8', () => {
    for (const [name, [light, dark]] of Object.entries(SPEC)) {
      expect(token(name, 'light'), `--${name} in light mode`).toBe(light)
      expect(token(name, 'dark'), `--${name} in dark mode`).toBe(dark)
    }
  })

  it('set nothing in dark mode that light mode lacks', () => {
    expect([...DARK.keys()].filter((name) => !LIGHT.has(name))).toEqual([])
  })

  it('give every shadow a dark value', () => {
    const shadows = [...LIGHT.keys()].filter((name) => name.startsWith('shadow-'))
    expect(shadows.length).toBeGreaterThan(0)
    expect(shadows.filter((name) => !DARK.has(name))).toEqual([])
  })

  it('turn on the browser’s dark controls in dark mode', () => {
    expect(css).toMatch(/\[data-theme='dark'\] \{\s*color-scheme: dark;/)
  })
})

describe.each(MODES)('contrast in %s mode', (mode) => {
  const c = (name: string) => color(name, mode)
  const white = hex('#ffffff')

  it('gives body, muted and colored text 4.5:1 on panels, the page and raised surfaces', () => {
    for (const text of ['ink', 'ink-muted', ...TEXT]) {
      for (const surface of ['panel', 'page', 'raised']) {
        expect(contrast(c(text), c(surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('gives text on fills 4.5:1', () => {
    for (const fill of ['sea-green', 'marigold', 'coral']) {
      expect(contrast(c('on-accent'), c(fill)), `on-accent on ${fill}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const fill of ['cerulean-strong', 'raspberry-strong']) {
      expect(contrast(white, c(fill)), `white on ${fill}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const text of ['mist', 'white']) {
      expect(contrast(c(text), c('band')), `${text} on the band`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('gives each stage heading text 4.5:1 on its fill', () => {
    for (const key of STAGE_KEYS) {
      const fill = key === 'negotiation' ? c('cerulean-strong') : c(`stage-${key}`)
      expect(contrast(c(`on-stage-${key}`), fill), key).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('gives tag text 4.5:1 on every stage and status tint', () => {
    const share = parseFloat(token('tint-tag', mode)) / 100
    for (const name of [...STAGE_KEYS.map((key) => `stage-${key}`), ...STATUS_COLORS]) {
      const tint = mix(c(name), share, c('panel'))
      expect(contrast(c('ink'), tint), `a ${name} tag`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('gives focus rings and field borders 3:1', () => {
    for (const surface of ['panel', 'raised']) {
      expect(contrast(c('focus'), c(surface)), `focus on ${surface}`).toBeGreaterThanOrEqual(3)
    }
    expect(contrast(c('control'), c('panel')), 'control on panel').toBeGreaterThanOrEqual(3)
  })
})

describe('Won and Lost in dark mode (decision 12)', () => {
  it('makes Won Sea Mist with Midnight text, and Lost slate with white text', () => {
    expect(token('color-stage-won', 'dark')).toBe('#cdd8db')
    expect(token('color-on-stage-won', 'dark')).toBe('#073b4c')
    expect(token('color-stage-lost', 'dark')).toBe('#52707a')
    expect(token('color-on-stage-lost', 'dark')).toBe('#ffffff')
  })
})

import type { StageKey, StatusKey } from './types'

// The six stages (R-DEAL-2) and their colors (decision 2). The backend has
// the same stages in backend/stages.py; a test on each side checks them.
// Colors are tokens from styles.css, so they follow light and dark mode
// (spec 3.8).

export interface Stage {
  key: StageKey
  name: string
  probability: number
  open: boolean
  /** The full color, for dots, bars and tag tints. */
  color: string
  /** The heading fill, and the text on it. Negotiation uses cerulean-strong
   * so its white text passes contrast. */
  fill: string
  onFill: string
}

function colors(key: StageKey): Pick<Stage, 'color' | 'fill' | 'onFill'> {
  const color = `var(--color-stage-${key})`
  return {
    color,
    fill: key === 'negotiation' ? 'var(--color-cerulean-strong)' : color,
    onFill: `var(--color-on-stage-${key})`,
  }
}

export const STAGES: Stage[] = [
  { key: 'new', name: 'New', probability: 10, open: true, ...colors('new') },
  { key: 'qualified', name: 'Qualified', probability: 25, open: true, ...colors('qualified') },
  { key: 'proposal', name: 'Proposal', probability: 50, open: true, ...colors('proposal') },
  { key: 'negotiation', name: 'Negotiation', probability: 75, open: true, ...colors('negotiation') },
  { key: 'won', name: 'Won', probability: 100, open: false, ...colors('won') },
  { key: 'lost', name: 'Lost', probability: 0, open: false, ...colors('lost') },
]

export const OPEN_STAGES = STAGES.filter((s) => s.open)

const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<StageKey, Stage>

export function stage(key: StageKey): Stage {
  return BY_KEY[key]
}

export function stageName(key: string): string {
  return BY_KEY[key as StageKey]?.name ?? key
}

export function isOpenStage(key: StageKey): boolean {
  return BY_KEY[key].open
}

export interface Status {
  key: StatusKey
  name: string
  plural: string
  color: string
}

export const STATUSES: Status[] = [
  { key: 'lead', name: 'Lead', plural: 'Leads', color: 'var(--color-coral)' },
  { key: 'qualified', name: 'Qualified', plural: 'Qualified', color: 'var(--color-marigold)' },
  { key: 'customer', name: 'Customer', plural: 'Customers', color: 'var(--color-sea-green)' },
]

export function status(key: StatusKey): Status {
  return STATUSES.find((s) => s.key === key) ?? STATUSES[0]
}

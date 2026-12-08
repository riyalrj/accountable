import type { StageKey, StatusKey } from './types'

// The six stages (R-DEAL-2) and their colors (decision 2). The backend has
// the same values in backend/stages.py; a test on each side checks them.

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

export const STAGES: Stage[] = [
  { key: 'new', name: 'New', probability: 10, open: true, color: '#06D6A0', fill: '#06D6A0', onFill: '#073B4C' },
  {
    key: 'qualified',
    name: 'Qualified',
    probability: 25,
    open: true,
    color: '#FFC145',
    fill: '#FFC145',
    onFill: '#073B4C',
  },
  {
    key: 'proposal',
    name: 'Proposal',
    probability: 50,
    open: true,
    color: '#F78C6B',
    fill: '#F78C6B',
    onFill: '#073B4C',
  },
  {
    key: 'negotiation',
    name: 'Negotiation',
    probability: 75,
    open: true,
    color: '#118AB2',
    fill: '#0F7799',
    onFill: '#FFFFFF',
  },
  { key: 'won', name: 'Won', probability: 100, open: false, color: '#073B4C', fill: '#073B4C', onFill: '#FFFFFF' },
  { key: 'lost', name: 'Lost', probability: 0, open: false, color: '#CDD8DB', fill: '#CDD8DB', onFill: '#073B4C' },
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
  { key: 'lead', name: 'Lead', plural: 'Leads', color: '#F78C6B' },
  { key: 'qualified', name: 'Qualified', plural: 'Qualified', color: '#FFC145' },
  { key: 'customer', name: 'Customer', plural: 'Customers', color: '#06D6A0' },
]

export function status(key: StatusKey): Status {
  return STATUSES.find((s) => s.key === key) ?? STATUSES[0]
}

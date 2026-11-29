// How each stage and status looks. This is look, not rules: stage names and probabilities come from /api/meta.

import type { StageKey, Status } from './types'

export type Swatch = {
  /** The full color, for fills without text, dots and chart marks. */
  fill: string
  /** The light tint, with Midnight text on it. */
  tint: string
  /** The darker shade, for text in this color on white or the page. */
  ink: string
}

export const STAGE_STYLE: Record<StageKey, Swatch> = {
  new: { fill: '#06D6A0', tint: '#CDF7EC', ink: '#037C5D' },
  qualified: { fill: '#FFC145', tint: '#FFF3DA', ink: '#8A6825' },
  proposal: { fill: '#F78C6B', tint: '#FDE8E1', ink: '#A15B46' },
  negotiation: { fill: '#118AB2', tint: '#CFE8F0', ink: '#0F7799' },
  won: { fill: '#073B4C', tint: '#DAE2E4', ink: '#073B4C' },
  lost: { fill: '#9DB0B6', tint: '#E6EBED', ink: '#4C727E' },
}

export const STATUS_STYLE: Record<Status, Swatch> = {
  lead: STAGE_STYLE.qualified,
  qualified: STAGE_STYLE.negotiation,
  customer: STAGE_STYLE.new,
}

export const STATUS_NAMES: Record<Status, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
}

export const ALERT: Swatch = { fill: '#EF476F', tint: '#FCDAE2', ink: '#C43A5B' }

export const INK = '#073B4C'
export const INK_MUTED = '#4C727E'
export const SEA_MIST = '#CDD8DB'
export const LOST_GREY = '#9DB0B6'
export const GRID = '#E3EAEC'

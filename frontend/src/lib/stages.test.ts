import { describe, expect, it } from 'vitest'
import { OPEN_STAGES, STAGES, STATUSES, stage } from './stages'

// The same values as backend/stages.py and docs/spec.md (R-DEAL-2, decision 2).

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('stages', () => {
  it('match the spec in order, probability and color', () => {
    expect(STAGES.map((s) => [s.key, s.name, s.probability, s.color])).toEqual([
      ['new', 'New', 10, '#06D6A0'],
      ['qualified', 'Qualified', 25, '#FFC145'],
      ['proposal', 'Proposal', 50, '#F78C6B'],
      ['negotiation', 'Negotiation', 75, '#118AB2'],
      ['won', 'Won', 100, '#073B4C'],
      ['lost', 'Lost', 0, '#CDD8DB'],
    ])
    expect(OPEN_STAGES.map((s) => s.key)).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
  })

  it('puts Negotiation on cerulean-strong behind white text', () => {
    expect(stage('negotiation').fill).toBe('#0F7799')
    expect(stage('negotiation').onFill).toBe('#FFFFFF')
  })

  it('gives every heading text that passes 4.5:1', () => {
    for (const s of STAGES) {
      expect(contrast(s.fill, s.onFill), s.name).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('colors the statuses Coral, Marigold and Sea Green', () => {
    expect(STATUSES.map((s) => [s.key, s.color])).toEqual([
      ['lead', '#F78C6B'],
      ['qualified', '#FFC145'],
      ['customer', '#06D6A0'],
    ])
  })
})

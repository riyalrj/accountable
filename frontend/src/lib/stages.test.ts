import { describe, expect, it } from 'vitest'
import { OPEN_STAGES, STAGES, STATUSES, stage } from './stages'

// The same stages as backend/stages.py and docs/spec.md (R-DEAL-2, decision 2).
// Their colors are tokens from styles.css; styles.test.ts checks the tokens'
// values and contrast in both modes.

describe('stages', () => {
  it('match the spec in order and probability', () => {
    expect(STAGES.map((s) => [s.key, s.name, s.probability])).toEqual([
      ['new', 'New', 10],
      ['qualified', 'Qualified', 25],
      ['proposal', 'Proposal', 50],
      ['negotiation', 'Negotiation', 75],
      ['won', 'Won', 100],
      ['lost', 'Lost', 0],
    ])
    expect(OPEN_STAGES.map((s) => s.key)).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
  })

  it('take their color, heading fill and heading text from the stage tokens', () => {
    for (const s of STAGES) {
      expect(s.color, s.name).toBe(`var(--color-stage-${s.key})`)
      expect(s.onFill, s.name).toBe(`var(--color-on-stage-${s.key})`)
      if (s.key !== 'negotiation') expect(s.fill, s.name).toBe(s.color)
    }
  })

  it('puts Negotiation’s heading on cerulean-strong', () => {
    expect(stage('negotiation').fill).toBe('var(--color-cerulean-strong)')
  })

  it('colors the statuses Coral, Marigold and Sea Green', () => {
    expect(STATUSES.map((s) => [s.key, s.color])).toEqual([
      ['lead', 'var(--color-coral)'],
      ['qualified', 'var(--color-marigold)'],
      ['customer', 'var(--color-sea-green)'],
    ])
  })
})

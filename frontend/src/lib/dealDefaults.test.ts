import { describe, expect, it } from 'vitest'
import { dealFormChange, type DealFormValues } from './dealDefaults'

const today = '2026-12-08'
const start: DealFormValues = {
  name: 'Northwind renewal',
  organization_id: 1,
  contact_id: null,
  stage: 'new',
  value: '45000',
  probability: '10',
  close_date: '2027-01-07',
}

describe('choosing a stage', () => {
  it("fills in the stage's probability", () => {
    expect(dealFormChange(start, 'stage', 'proposal', today).probability).toBe('50')
  })

  it('fills in today for Won and Lost', () => {
    expect(dealFormChange(start, 'stage', 'won', today)).toMatchObject({ probability: '100', close_date: today })
    expect(dealFormChange(start, 'stage', 'lost', today)).toMatchObject({ probability: '0', close_date: today })
  })

  it('leaves the date alone for an open stage', () => {
    expect(dealFormChange(start, 'stage', 'negotiation', today).close_date).toBe('2027-01-07')
  })

  it('changes nothing when the same stage is chosen again', () => {
    const handSet = { ...start, probability: '33' }
    expect(dealFormChange(handSet, 'stage', 'new', today).probability).toBe('33')
  })
})

describe('after that', () => {
  it("keeps the user's own changes", () => {
    let values = dealFormChange(start, 'stage', 'won', today)
    values = dealFormChange(values, 'close_date', '2026-12-01', today)
    values = dealFormChange(values, 'probability', '90', today)
    values = dealFormChange(values, 'name', 'Renamed', today)
    expect(values).toMatchObject({ stage: 'won', close_date: '2026-12-01', probability: '90', name: 'Renamed' })
  })
})

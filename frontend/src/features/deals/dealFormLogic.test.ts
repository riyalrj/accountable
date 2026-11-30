import { describe, expect, it } from 'vitest'
import { META } from '../../test/helpers'
import {
  changedFields,
  chooseOrganization,
  chooseStage,
  dealValues,
  newDealValues,
  parseMoney,
  toBody,
} from './dealFormLogic'
import type { Deal } from '../../lib/types'

const halden = { id: 1, name: 'Halden Foods' }
const orrin = { id: 2, name: 'Orrin Analytics' }
const maya = { id: 7, name: 'Maya Chen' }

const deal: Deal = {
  id: 3,
  name: 'Renewal',
  organization: halden,
  contact: maya,
  stage: 'proposal',
  value: 48000,
  probability: 50,
  close_date: '2027-01-15',
  late: false,
  expected: 24000,
  position: 0,
  created_at: '2026-11-01T10:00:00',
  updated_at: '2026-11-01T10:00:00',
}

describe('dealFormLogic', () => {
  it('a new deal defaults to New, 10% and 30 days from today', () => {
    const values = newDealValues(META)
    expect(values.stage).toBe('new')
    expect(values.probability).toBe('10')
    expect(values.close_date).toBe('2026-12-29')
    expect(values.organization).toBeNull()
  })

  it('a new deal added in a column starts at that stage', () => {
    const values = newDealValues(META, { stage: 'negotiation', organization: halden })
    expect([values.stage, values.probability, values.close_date]).toEqual(['negotiation', '75', '2026-12-29'])
    expect(values.organization).toEqual(halden)
    expect(newDealValues(META, { stage: 'won' }).close_date).toBe('2026-11-29')
  })

  it('choosing a stage fills in its probability, and a probability typed afterwards is kept', () => {
    const before = dealValues(deal)
    const chosen = chooseStage(before, 'negotiation', META)
    expect(chosen.probability).toBe('75')
    const typed = { ...chosen, probability: '60' }
    expect(changedFields(before, typed)).toEqual({ stage: 'negotiation', probability: 60 })
  })

  it('choosing Won or Lost fills in today, and moving back to an open stage leaves the date', () => {
    const won = chooseStage(dealValues(deal), 'won', META)
    expect(won.close_date).toBe('2026-11-29')
    expect(won.probability).toBe('100')
    expect(chooseStage(dealValues(deal), 'lost', META).close_date).toBe('2026-11-29')
    const back = chooseStage(won, 'qualified', META)
    expect(back.close_date).toBe('2026-11-29')
    expect(back.probability).toBe('25')
  })

  it('changing the organization clears a main contact who is not there', () => {
    const values = dealValues(deal)
    expect(chooseOrganization(values, orrin).contact).toBeNull()
    expect(chooseOrganization(values, null).contact).toBeNull()
    expect(chooseOrganization(values, halden).contact).toEqual(maya)
  })

  it('sends only the fields that changed', () => {
    const before = dealValues(deal)
    expect(changedFields(before, before)).toEqual({})
    expect(changedFields(before, { ...before, name: 'Renewal 2027' })).toEqual({ name: 'Renewal 2027' })
    expect(changedFields(before, chooseOrganization(before, orrin))).toEqual({ organization_id: 2, contact_id: null })
  })

  it('reads money as whole dollars', () => {
    expect(parseMoney('48000')).toBe(48000)
    expect(parseMoney('$48,000')).toBe(48000)
    expect(parseMoney('0')).toBe(0)
    expect(parseMoney('48.5')).toBeNull()
    expect(parseMoney('-1')).toBeNull()
    expect(parseMoney('lots')).toBeNull()
    expect(toBody({ ...dealValues(deal), value: '$1,000', probability: '' })).toMatchObject({
      value: 1000,
      probability: null,
    })
  })
})

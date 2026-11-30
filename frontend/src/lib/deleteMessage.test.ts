import { describe, expect, it } from 'vitest'
import {
  activityDeleteMessage,
  contactDeleteMessage,
  dealDeleteMessage,
  organizationDeleteMessage,
} from './deleteMessage'

const halden = { id: 1, name: 'Halden Foods' }

describe('organizationDeleteMessage', () => {
  it('gives each count', () => {
    expect(organizationDeleteMessage({ name: 'Halden Foods', contacts: 4, deals: 3, activities: 27 })).toBe(
      "Delete Halden Foods? This also deletes 4 contacts, 3 deals and 27 activities. This can't be undone.",
    )
  })

  it('leaves out zero counts and uses the singular', () => {
    expect(organizationDeleteMessage({ name: 'Halden Foods', contacts: 1, deals: 0, activities: 1 })).toBe(
      "Delete Halden Foods? This also deletes 1 contact and 1 activity. This can't be undone.",
    )
    expect(organizationDeleteMessage({ name: 'Halden Foods', contacts: 0, deals: 0, activities: 0 })).toBe(
      "Delete Halden Foods? This can't be undone.",
    )
  })
})

describe('contactDeleteMessage', () => {
  it('counts their activities and the deals that stay', () => {
    expect(contactDeleteMessage({ name: 'Maya Chen', activities: 6, deals: 2, organization: halden })).toBe(
      'Delete Maya Chen? This also deletes 6 activities. Their 2 deals stay with Halden Foods, with no main contact.',
    )
  })

  it('leaves out zero counts', () => {
    expect(contactDeleteMessage({ name: 'Maya Chen', activities: 0, deals: 1, organization: halden })).toBe(
      'Delete Maya Chen? Their 1 deal stays with Halden Foods, with no main contact.',
    )
    expect(contactDeleteMessage({ name: 'Maya Chen', activities: 1, deals: 0, organization: halden })).toBe(
      'Delete Maya Chen? This also deletes 1 activity.',
    )
    expect(contactDeleteMessage({ name: 'Sam Lead', activities: 0, deals: 0, organization: null })).toBe(
      'Delete Sam Lead?',
    )
  })
})

describe('dealDeleteMessage', () => {
  it('counts its activities', () => {
    expect(dealDeleteMessage({ name: 'Halden renewal', activities: 5 })).toBe(
      'Delete Halden renewal? This also deletes 5 activities.',
    )
    expect(dealDeleteMessage({ name: 'Halden renewal', activities: 0 })).toBe('Delete Halden renewal?')
  })
})

describe('activityDeleteMessage', () => {
  it('names the type and date', () => {
    expect(activityDeleteMessage('call', '2026-11-12T14:30:00')).toBe('Delete this call from Nov 12, 2026?')
  })
})

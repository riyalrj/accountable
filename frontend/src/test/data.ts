// Records shaped as the API returns them (src/lib/types.ts), for the tests.
import type {
  Activity,
  Board,
  Column,
  Contact,
  ContactPage,
  ContactRow,
  Dashboard,
  Deal,
  DealDetails,
  Organization,
  OrganizationRow,
  StageKey,
  TimelineEntry,
} from '../lib/types'

export const LONG_AGO = '2020-01-15'
export const FAR_AHEAD = '2099-06-30'

export function orgRow(over: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id: 1,
    name: 'Acme Robotics',
    industry: 'Manufacturing',
    website: 'www.acme.example',
    contacts: 3,
    open_deals: 2,
    open_value: 125000,
    ...over,
  }
}

export function contactRow(over: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 11,
    name: 'Dana Whitfield',
    email: 'dana@acme.example',
    phone: '(212) 555-0101',
    job_title: 'Head of Operations',
    status: 'lead',
    organization_id: 1,
    organization_name: 'Acme Robotics',
    ...over,
  }
}

export function deal(over: Partial<Deal> = {}): Deal {
  return {
    id: 21,
    name: 'Acme line 3 retrofit',
    organization_id: 1,
    organization_name: 'Acme Robotics',
    contact_id: 11,
    contact_name: 'Dana Whitfield',
    stage: 'proposal',
    value: 48000,
    probability: 50,
    close_date: FAR_AHEAD,
    position: 1,
    is_late: false,
    ...over,
  }
}

export function dealDetails(over: Partial<DealDetails> = {}): DealDetails {
  return {
    ...deal(),
    expected: 24000,
    created_at: '2026-10-01T15:00:00Z',
    updated_at: '2026-11-01T15:00:00Z',
    ...over,
  }
}

export function organization(over: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: 'Acme Robotics',
    website: 'www.acme.example',
    industry: 'Manufacturing',
    notes: 'Three plants.\nPays on time.',
    contacts: [
      {
        id: 11,
        name: 'Dana Whitfield',
        job_title: 'Head of Operations',
        email: 'dana@acme.example',
        phone: null,
        status: 'lead',
      },
      { id: 12, name: 'Ravi Shah', job_title: null, email: null, phone: null, status: 'customer' },
    ],
    deals: [deal(), deal({ id: 22, name: 'Acme spares', contact_id: null, contact_name: null, is_late: true })],
    ...over,
  }
}

export function contact(over: Partial<Contact> = {}): Contact {
  return {
    ...contactRow(),
    deals: [deal(), deal({ id: 23, name: 'Freelance audit', organization_id: null, organization_name: null })],
    ...over,
  }
}

export function activityEntry(over: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: 'activity',
    id: 31,
    at: '2026-12-01T17:30:00Z',
    type: 'call',
    description: 'Talked through the quote.',
    follow_up_date: null,
    done: false,
    from: null,
    to: null,
    deal: { id: 21, name: 'Acme line 3 retrofit' },
    contact: { id: 11, name: 'Dana Whitfield' },
    ...over,
  }
}

export function stageChange(over: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    ...activityEntry(),
    kind: 'stage_change',
    id: 41,
    type: null,
    description: null,
    from: 'qualified',
    to: 'proposal',
    ...over,
  }
}

export function statusChange(over: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    ...activityEntry(),
    kind: 'status_change',
    id: 51,
    type: null,
    description: null,
    ...over,
  }
}

export function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 31,
    type: 'call',
    contact_id: 11,
    contact_name: 'Dana Whitfield',
    deal_id: null,
    deal_name: null,
    description: 'Talked through the quote.',
    occurred_at: '2026-12-01T17:30:00Z',
    follow_up_date: null,
    done: false,
    ...over,
  }
}

export function contactPage(items: ContactRow[] = [contactRow()]): ContactPage {
  return { items, total: items.length, counts: { all: 70, lead: 25, qualified: 15, customer: 30 } }
}

function column(stage: StageKey, cards: Deal[], hidden = 0): Column {
  return {
    stage,
    count: cards.length,
    value: cards.reduce((sum, c) => sum + c.value, 0),
    expected: cards.reduce((sum, c) => sum + Math.round((c.value * c.probability) / 100), 0),
    hidden,
    cards,
  }
}

/** A board with two cards in Proposal, one in Negotiation, one won and an
 * empty New column. */
export function board(): Board {
  const proposal = [
    deal({ id: 21, name: 'Acme line 3 retrofit', stage: 'proposal', position: 1 }),
    deal({ id: 24, name: 'Birch school tablets', stage: 'proposal', position: 2, is_late: true, close_date: LONG_AGO }),
  ]
  const negotiation = [deal({ id: 25, name: 'Cobalt renewal', stage: 'negotiation', probability: 75, value: 90000 })]
  const won = [deal({ id: 26, name: 'Delta pilot', stage: 'won', probability: 100, value: 30000 })]
  return {
    columns: [
      column('new', []),
      column('qualified', [deal({ id: 27, name: 'Echo survey', stage: 'qualified', probability: 25, value: 12000 })]),
      column('proposal', proposal),
      column('negotiation', negotiation),
      column('won', won, 12),
      column('lost', [], 1),
    ],
    totals: { count: 4, value: 198000, expected: 103500 },
    today: '2026-12-08',
  }
}

export function dashboard(over: Partial<Dashboard> = {}): Dashboard {
  const months = Array.from({ length: 13 }, (_, i) => {
    const month = new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 7)
    return { month, revenue: i === 6 ? 180000 : 40000 + i * 1000, count: i % 3 }
  })
  return {
    today: '2026-12-08',
    months,
    year: { revenue: 760000, count: 14 },
    open: { count: 30, value: 1500000, expected: 640000 },
    stages: [
      { stage: 'new', count: 9, value: 400000, expected: 40000 },
      { stage: 'qualified', count: 8, value: 350000, expected: 87500 },
      { stage: 'proposal', count: 7, value: 450000, expected: 225000 },
      { stage: 'negotiation', count: 6, value: 300000, expected: 225000 },
    ],
    won_this_month: { value: 52000, count: 2 },
    win_rate: { won: 24, lost: 9, rate: 0.727 },
    funnel: [
      { stage: 'new', value: 2000000, count: 60, carried_on: 0.6 },
      { stage: 'qualified', value: 1200000, count: 40, carried_on: 0.5 },
      { stage: 'proposal', value: 600000, count: 20, carried_on: 0 },
      { stage: 'negotiation', value: 0, count: 0, carried_on: null },
    ],
    follow_ups: {
      overdue: [
        {
          id: 61,
          type: 'call',
          description: 'Chase the signed quote',
          follow_up_date: '2026-12-04',
          occurred_at: '2026-11-28T16:00:00Z',
          contact: null,
          deal: { id: 21, name: 'Acme line 3 retrofit' },
        },
      ],
      today: [
        {
          id: 62,
          type: 'email',
          description: 'Send the pricing sheet',
          follow_up_date: '2026-12-08',
          occurred_at: '2026-12-02T16:00:00Z',
          contact: { id: 11, name: 'Dana Whitfield' },
          deal: null,
        },
      ],
      week: [
        {
          id: 63,
          type: 'note',
          description: 'Check the budget',
          follow_up_date: '2026-12-11',
          occurred_at: '2026-12-03T16:00:00Z',
          contact: { id: 12, name: 'Lee Park' },
          deal: null,
        },
        {
          id: 64,
          type: 'note',
          description: 'Nobody attached',
          follow_up_date: '2026-12-12',
          occurred_at: '2026-12-03T16:00:00Z',
          contact: null,
          deal: null,
        },
      ],
      later: 5,
    },
    recent: [
      activityEntry({ id: 71, at: '2026-12-08T17:12:00Z' }),
      activityEntry({ id: 72, deal: null, type: 'email', description: 'Sent the deck.' }),
      stageChange({ id: 73 }),
      statusChange({ id: 74 }),
      statusChange({ id: 75, deal: { id: null, name: 'A deleted deal' }, contact: { id: null, name: null } }),
    ],
    alerts: { overdue: 1, late: 3 },
    ...over,
  }
}

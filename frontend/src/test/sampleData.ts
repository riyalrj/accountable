// A small, consistent set of records for the page tests, and a fake API that serves them.

import type {
  Card,
  Contact,
  ContactRow,
  Dashboard,
  Deal,
  DealRow,
  Organization,
  OrganizationRow,
  Pipeline,
  StageKey,
  Timeline,
  TimelineItem,
} from '../lib/types'
import { mockApi, page } from './helpers'

export const halden: Organization = {
  id: 1,
  name: 'Halden Foods',
  website: 'https://haldenfoods.example.com',
  industry: 'Food',
  notes: 'Prefers calls on Tuesdays',
  contact_count: 1,
  open_deal_count: 1,
  open_value: 48000,
  deal_count: 2,
  won_value: 30000,
  created_at: '2026-01-05T09:00:00',
  updated_at: '2026-01-05T09:00:00',
}

export const orrin: Organization = {
  id: 2,
  name: 'Orrin Analytics',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 1,
  open_value: 12000,
  deal_count: 1,
  won_value: 0,
  created_at: '2026-02-01T09:00:00',
  updated_at: '2026-02-01T09:00:00',
}

export const maya: Contact = {
  id: 7,
  name: 'Maya Chen',
  email: 'maya@haldenfoods.example.com',
  phone: '(415) 555-0142',
  job_title: 'Head of Operations',
  status: 'customer',
  organization: { id: 1, name: 'Halden Foods' },
  created_at: '2026-01-06T09:00:00',
  updated_at: '2026-01-06T09:00:00',
}

export const ben: Contact = {
  id: 8,
  name: 'Ben Okafor',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: null,
  created_at: '2026-03-01T09:00:00',
  updated_at: '2026-03-01T09:00:00',
}

export const renewal: Deal = {
  id: 3,
  name: 'Halden renewal',
  organization: { id: 1, name: 'Halden Foods' },
  contact: { id: 7, name: 'Maya Chen' },
  stage: 'proposal',
  value: 48000,
  probability: 50,
  close_date: '2026-12-15',
  late: false,
  expected: 24000,
  position: 0,
  created_at: '2026-10-01T09:00:00',
  updated_at: '2026-11-01T09:00:00',
}

export const pilot: Deal = {
  id: 4,
  name: 'Orrin pilot',
  organization: { id: 2, name: 'Orrin Analytics' },
  contact: null,
  stage: 'negotiation',
  value: 12000,
  probability: 75,
  close_date: '2026-11-20',
  late: true,
  expected: 9000,
  position: 0,
  created_at: '2026-09-01T09:00:00',
  updated_at: '2026-11-02T09:00:00',
}

const ORGANIZATIONS: OrganizationRow[] = [halden, orrin]
const CONTACTS: ContactRow[] = [maya, ben]
const DEALS: DealRow[] = [renewal, pilot]

export const contactTimeline: Timeline = {
  items: [
    {
      kind: 'activity',
      id: 21,
      at: '2026-11-25T10:00:00',
      type: 'call',
      description: 'Walked through the renewal terms',
      follow_up_date: '2026-12-02',
      done: false,
      overdue: false,
      due_in_days: 3,
      contact_id: 7,
      deal_id: null,
    },
    {
      kind: 'stage_change',
      id: 31,
      at: '2026-11-01T09:00:00',
      deal_id: 3,
      from_stage: 'qualified',
      to_stage: 'proposal',
      deal: { id: 3, name: 'Halden renewal' },
    },
  ],
  has_more: false,
}

export const dealTimeline: Timeline = {
  items: [
    {
      kind: 'activity',
      id: 22,
      at: '2026-11-24T15:30:00',
      type: 'email',
      description: 'Sent the revised pricing',
      follow_up_date: null,
      done: false,
      overdue: false,
      due_in_days: null,
      contact_id: null,
      deal_id: 3,
    },
    {
      kind: 'stage_change',
      id: 31,
      at: '2026-11-01T09:00:00',
      deal_id: 3,
      from_stage: 'qualified',
      to_stage: 'proposal',
    },
    { kind: 'stage_change', id: 30, at: '2026-10-01T09:00:00', deal_id: 3, from_stage: null, to_stage: 'qualified' },
  ],
  has_more: false,
}

const MONTHS = [
  '2025-12',
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
]

export const dashboard: Dashboard = {
  today: '2026-11-29',
  revenue_this_month: 30000,
  revenue_last_month: 24000,
  change_pct: 25,
  won_this_month: 1,
  open_value: 60000,
  open_count: 2,
  expected: 33000,
  win_rate: 67,
  won_12m: 2,
  lost_12m: 1,
  months: MONTHS.map((month, index) => ({
    month,
    revenue: index === 11 ? 30000 : index === 10 ? 24000 : index * 1000,
    won: index >= 10 ? 1 : 0,
    lost: index === 5 ? 1 : 0,
  })),
  pipeline: [
    { stage: 'new', count: 0, value: 0, expected: 0 },
    { stage: 'qualified', count: 0, value: 0, expected: 0 },
    { stage: 'proposal', count: 1, value: 48000, expected: 24000 },
    { stage: 'negotiation', count: 1, value: 12000, expected: 9000 },
  ],
  funnel: [
    { stage: 'new', value: 90000, share_of_previous: null },
    { stage: 'qualified', value: 70000, share_of_previous: 78 },
    { stage: 'proposal', value: 60000, share_of_previous: 86 },
    { stage: 'negotiation', value: 42000, share_of_previous: 70 },
    { stage: 'won', value: 30000, share_of_previous: 71 },
  ],
  follow_ups: {
    overdue: [
      {
        activity_id: 41,
        type: 'call',
        description: 'Chase the signed order form',
        follow_up_date: '2026-11-27',
        due_in_days: -2,
        record: { kind: 'deal', id: 4, name: 'Orrin pilot' },
      },
    ],
    coming_up: [
      {
        activity_id: 21,
        type: 'call',
        description: 'Walked through the renewal terms',
        follow_up_date: '2026-12-02',
        due_in_days: 3,
        record: { kind: 'contact', id: 7, name: 'Maya Chen' },
      },
    ],
  },
  recent: [
    { ...(contactTimeline.items[0] as TimelineItem), record: { kind: 'contact', id: 7, name: 'Maya Chen' } },
    { ...(dealTimeline.items[1] as TimelineItem), record: { kind: 'deal', id: 3, name: 'Halden renewal' } },
  ],
}

function card(deal: Deal): Card {
  const { id, name, organization, contact, value, probability, close_date, late } = deal
  return { id, name, organization, contact, value, probability, close_date, late }
}

const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const pipeline: Pipeline = {
  open_value: 60000,
  open_expected: 33000,
  open_count: 2,
  late_count: 1,
  columns: STAGES.map((stage) => {
    const deals = [renewal, pilot].filter((deal) => deal.stage === stage)
    return {
      stage,
      count: deals.length,
      value: deals.reduce((sum, deal) => sum + deal.value, 0),
      expected: deals.reduce((sum, deal) => sum + deal.expected, 0),
      closed_window_days: stage === 'won' || stage === 'lost' ? 30 : null,
      deals: deals.map(card),
    }
  }),
}

/** A list endpoint that honours the search box, as the real one does. */
function searchable<T extends { name: string }>(rows: T[]) {
  return (url: URL) => {
    const q = (url.searchParams.get('q') ?? '').toLowerCase()
    return page(rows.filter((row) => row.name.toLowerCase().includes(q)))
  }
}

/** Serves every page's data. Pass handlers to add endpoints or replace these. */
export function sampleApi(handlers: Record<string, unknown> = {}) {
  return mockApi({
    'GET /api/organizations': searchable(ORGANIZATIONS),
    'GET /api/organizations/1': halden,
    'GET /api/organizations/2': orrin,
    'GET /api/organizations/industries': ['Food', 'Software'],
    'GET /api/contacts': searchable(CONTACTS),
    'GET /api/contacts/7': maya,
    'GET /api/contacts/8': ben,
    'GET /api/contacts/7/timeline': contactTimeline,
    'GET /api/contacts/8/timeline': { items: [], has_more: false },
    'GET /api/deals': searchable(DEALS),
    'GET /api/deals/3': renewal,
    'GET /api/deals/4': pilot,
    'GET /api/deals/3/timeline': dealTimeline,
    'GET /api/deals/4/timeline': { items: [], has_more: false },
    'GET /api/dashboard': dashboard,
    'GET /api/pipeline': pipeline,
    ...handlers,
  })
}

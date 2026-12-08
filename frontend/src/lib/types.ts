// The shapes the API returns (docs/spec.md section 3.5).

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type StatusKey = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

export interface Page<T> {
  items: T[]
  total: number
}

export interface OrganizationRow {
  id: number
  name: string
  industry: string | null
  website: string | null
  contacts: number
  open_deals: number
  open_value: number
}

export interface ContactRow {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: StatusKey
  organization_id: number | null
  organization_name: string | null
}

export interface ContactPage extends Page<ContactRow> {
  counts: Record<StatusKey | 'all', number>
}

export interface Deal {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: StageKey
  value: number
  probability: number
  close_date: string
  position: number
  is_late: boolean
}

export interface DealDetails extends Deal {
  expected: number
  created_at: string
  updated_at: string
}

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contacts: Array<Pick<ContactRow, 'id' | 'name' | 'job_title' | 'email' | 'phone' | 'status'>>
  deals: Deal[]
}

export interface Contact extends ContactRow {
  deals: Deal[]
}

export interface Option {
  id: number
  name: string
  organization_id?: number | null
  organization_name?: string | null
}

export interface Activity {
  id: number
  type: ActivityType
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
}

export interface Ref {
  id: number | null
  name: string | null
}

export interface TimelineEntry {
  kind: 'activity' | 'stage_change' | 'status_change'
  id: number
  at: string
  type: ActivityType | null
  description: string | null
  follow_up_date: string | null
  done: boolean | null
  from: string | null
  to: string | null
  deal: Ref | null
  contact: Ref | null
}

export interface Column {
  stage: StageKey
  count: number
  value: number
  expected: number
  hidden: number
  cards: Deal[]
}

export interface Totals {
  count: number
  value: number
  expected: number
}

export interface Board {
  columns: Column[]
  totals: Totals
  today: string
}

export interface MonthFigure {
  month: string
  revenue: number
  count: number
}

export interface FollowUp {
  id: number
  type: ActivityType
  description: string
  follow_up_date: string
  occurred_at: string
  contact: Ref | null
  deal: Ref | null
}

export interface Dashboard {
  today: string
  months: MonthFigure[]
  year: { revenue: number; count: number }
  open: Totals
  stages: Array<{ stage: StageKey; count: number; value: number; expected: number }>
  won_this_month: { value: number; count: number }
  win_rate: { won: number; lost: number; rate: number | null }
  funnel: Array<{ stage: StageKey; value: number; count: number; carried_on: number | null }>
  follow_ups: { overdue: FollowUp[]; today: FollowUp[]; week: FollowUp[]; later: number }
  recent: TimelineEntry[]
  alerts: { overdue: number; late: number }
}

// The shapes the API returns. Dates are YYYY-MM-DD and times have no timezone.

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

export type Ref = { id: number; name: string }

export type Stage = { key: StageKey; name: string; probability: number; open: boolean }
export type Meta = {
  today: string
  stages: Stage[]
  new_deal: { stage: StageKey; probability: number; close_date: string }
}

export type ListPage<T> = { items: T[]; total: number; page: number; page_size: number }

export type OrganizationRow = {
  id: number
  name: string
  website: string | null
  industry: string | null
  contact_count: number
  open_deal_count: number
  open_value: number
}

export type Organization = OrganizationRow & {
  notes: string | null
  deal_count: number
  won_value: number
  created_at: string
  updated_at: string
}

export type ContactRow = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization: Ref | null
}

export type Contact = ContactRow & { created_at: string; updated_at: string }

export type DealRow = {
  id: number
  name: string
  organization: Ref
  contact: Ref | null
  stage: StageKey
  value: number
  probability: number
  close_date: string
  late: boolean
}

export type Deal = DealRow & { expected: number; position: number; created_at: string; updated_at: string }

export type Activity = {
  id: number
  type: ActivityType
  contact_id: number | null
  deal_id: number | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  overdue: boolean
  due_in_days: number | null
}

export type TimelineItem = {
  kind: 'activity' | 'stage_change'
  id: number
  at: string
  type?: ActivityType | null
  description?: string | null
  follow_up_date?: string | null
  done?: boolean | null
  overdue?: boolean | null
  due_in_days?: number | null
  contact_id?: number | null
  deal_id?: number | null
  from_stage?: StageKey | null
  to_stage?: StageKey | null
  deal?: Ref | null
}

export type Timeline = { items: TimelineItem[]; has_more: boolean }

export type OrganizationDeletePreview = { name: string; contacts: number; deals: number; activities: number }
export type ContactDeletePreview = { name: string; activities: number; deals: number; organization: Ref | null }
export type DealDeletePreview = { name: string; activities: number }

export type Card = {
  id: number
  name: string
  organization: Ref
  contact: Ref | null
  value: number
  probability: number
  close_date: string
  late: boolean
}

export type Column = {
  stage: StageKey
  count: number
  value: number
  expected: number
  closed_window_days: number | null
  deals: Card[]
}

export type Pipeline = {
  open_value: number
  open_expected: number
  open_count: number
  late_count: number
  columns: Column[]
}

export type RecordRef = { kind: 'contact' | 'deal'; id: number; name: string }

export type FollowUp = {
  activity_id: number
  type: ActivityType
  description: string
  follow_up_date: string
  due_in_days: number
  record: RecordRef
}

export type MonthFigures = { month: string; revenue: number; won: number; lost: number }
export type StageFigures = { stage: StageKey; count: number; value: number; expected: number }
export type FunnelStep = { stage: StageKey; value: number; share_of_previous: number | null }
export type RecentItem = TimelineItem & { record: RecordRef }

export type Dashboard = {
  today: string
  revenue_this_month: number
  revenue_last_month: number
  change_pct: number | null
  won_this_month: number
  open_value: number
  open_count: number
  expected: number
  win_rate: number | null
  won_12m: number
  lost_12m: number
  months: MonthFigures[]
  pipeline: StageFigures[]
  funnel: FunnelStep[]
  follow_ups: { overdue: FollowUp[]; coming_up: FollowUp[] }
  recent: RecentItem[]
}

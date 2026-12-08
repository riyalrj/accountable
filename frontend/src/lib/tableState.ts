// Table state kept in the address (R-TAB-4): q, sort, dir, page, size and the
// filters status, stage and late.

import type { StageKey, StatusKey } from './types'

export type TableKind = 'organizations' | 'contacts' | 'deals'
export type Direction = 'asc' | 'desc'

export const PAGE_SIZES = [25, 50, 100] as const
export type PageSize = (typeof PAGE_SIZES)[number]

export interface TableState {
  q: string
  sort: string
  dir: Direction
  page: number
  size: PageSize
  status: StatusKey | null
  stage: StageKey | null
  late: boolean
}

export const SORTABLE: Record<TableKind, string[]> = {
  organizations: ['name', 'industry', 'website', 'contacts', 'open_deals', 'open_value'],
  contacts: ['name', 'status', 'organization', 'job_title', 'email', 'phone'],
  deals: ['name', 'organization', 'contact', 'stage', 'value', 'probability', 'close_date'],
}

const DEFAULT_SORT: Record<TableKind, { sort: string; dir: Direction }> = {
  organizations: { sort: 'name', dir: 'asc' },
  contacts: { sort: 'name', dir: 'asc' },
  deals: { sort: 'close_date', dir: 'desc' },
}

const STATUSES: StatusKey[] = ['lead', 'qualified', 'customer']
const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export function defaults(kind: TableKind): TableState {
  return {
    q: '',
    ...DEFAULT_SORT[kind],
    page: 1,
    size: 25,
    status: null,
    stage: null,
    late: false,
  }
}

/** Read the state from the address. Bad values fall back to the defaults. */
export function readTableState(kind: TableKind, params: URLSearchParams): TableState {
  const state = defaults(kind)
  state.q = params.get('q') ?? ''
  const sort = params.get('sort')
  if (sort && SORTABLE[kind].includes(sort)) {
    state.sort = sort
    state.dir = 'asc'
  }
  const dir = params.get('dir')
  if (dir === 'asc' || dir === 'desc') state.dir = dir
  const page = Number(params.get('page'))
  if (Number.isInteger(page) && page >= 1) state.page = page
  const size = Number(params.get('size'))
  if ((PAGE_SIZES as readonly number[]).includes(size)) state.size = size as PageSize
  if (kind === 'contacts') {
    const value = params.get('status') as StatusKey | null
    if (value && STATUSES.includes(value)) state.status = value
  }
  if (kind === 'deals') {
    const value = params.get('stage') as StageKey | null
    if (value && STAGES.includes(value)) state.stage = value
    state.late = params.get('late') === 'true'
  }
  return state
}

/** Write the state to address parameters, leaving out the defaults. */
export function writeTableState(kind: TableKind, state: TableState): URLSearchParams {
  const base = defaults(kind)
  const params = new URLSearchParams()
  if (state.q) params.set('q', state.q)
  if (state.sort !== base.sort || state.dir !== base.dir) {
    params.set('sort', state.sort)
    params.set('dir', state.dir)
  }
  if (state.page !== 1) params.set('page', String(state.page))
  if (state.size !== base.size) params.set('size', String(state.size))
  if (state.status) params.set('status', state.status)
  if (state.stage) params.set('stage', state.stage)
  if (state.late) params.set('late', 'true')
  return params
}

export type TableChange =
  | { type: 'search'; q: string }
  | { type: 'sort'; column: string }
  | { type: 'page'; page: number }
  | { type: 'size'; size: PageSize }
  | { type: 'status'; status: StatusKey | null }
  | { type: 'stage'; stage: StageKey | null }
  | { type: 'late'; late: boolean }

/** Apply a change. A new search, filter or sort goes back to page 1. Typing
 * replaces the history entry; the other changes add one, so Back steps
 * through views rather than keystrokes (plan decision). */
export function changeTableState(state: TableState, change: TableChange): { state: TableState; replace: boolean } {
  switch (change.type) {
    case 'search':
      return { state: { ...state, q: change.q, page: 1 }, replace: true }
    case 'sort': {
      const same = state.sort === change.column
      const dir: Direction = same ? (state.dir === 'asc' ? 'desc' : 'asc') : 'asc'
      return { state: { ...state, sort: change.column, dir, page: 1 }, replace: false }
    }
    case 'page':
      return { state: { ...state, page: Math.max(1, change.page) }, replace: false }
    case 'size':
      return { state: { ...state, size: change.size, page: 1 }, replace: false }
    case 'status':
      return { state: { ...state, status: change.status, page: 1 }, replace: false }
    case 'stage':
      return { state: { ...state, stage: change.stage, page: 1 }, replace: false }
    case 'late':
      return { state: { ...state, late: change.late, page: 1 }, replace: false }
  }
}

/** The query parameters for the API. */
export function apiParams(state: TableState): Record<string, string | number | boolean | null> {
  return {
    q: state.q.trim() || null,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
    size: state.size,
    status: state.status,
    stage: state.stage,
    late: state.late || null,
  }
}

/** "1-25 of 2,431" */
export function rangeText(page: number, size: number, total: number): string {
  if (total === 0) return '0 of 0'
  const first = (page - 1) * size + 1
  const last = Math.min(page * size, total)
  return `${first.toLocaleString('en-US')}-${last.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`
}

// Query keys and hooks per resource. After any successful save, every query
// is invalidated (plan decision): one user, a small API, and the dashboard is
// always current (R-DASH-7).

import {
  QueryClient,
  keepPreviousData,
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ApiError, api } from './api'
import { apiParams, type TableKind, type TableState } from './tableState'
import type {
  Board,
  Contact,
  ContactPage,
  ContactRow,
  Dashboard,
  DealDetails,
  Deal,
  Option,
  Organization,
  OrganizationRow,
  Page,
  TimelineEntry,
} from './types'

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && ['not-found', 'invalid'].includes(error.kind)),
      },
    },
  })
}

export const keys = {
  table: (kind: TableKind, state: TableState) => [kind, 'list', apiParams(state)] as const,
  record: (kind: 'organizations' | 'contacts' | 'deals', id: number) => [kind, 'one', id] as const,
  timeline: (kind: 'contacts' | 'deals', id: number) => [kind, 'timeline', id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
  industries: ['industries'] as const,
  options: (kind: 'organizations' | 'contacts', q: string, organizationId?: number | null) =>
    [kind, 'options', q, organizationId ?? null] as const,
}

type TableResult = {
  organizations: Page<OrganizationRow>
  contacts: ContactPage
  deals: Page<Deal>
}

/** A page of a table. useTableState prefetches it as soon as the search,
 * sort, page or filter changes, so the request doesn't wait for the page to
 * re-render for the new address (R-PERF-2). */
export function tableQuery<K extends TableKind>(kind: K, state: TableState) {
  return queryOptions({
    queryKey: keys.table(kind, state),
    queryFn: ({ signal }) => api<TableResult[K]>(`/${kind}`, { params: apiParams(state), signal }),
  })
}

export function useTable<K extends TableKind>(kind: K, state: TableState) {
  return useQuery({
    ...tableQuery(kind, state),
    // The old rows stay while the next page loads (spec 3.7).
    placeholderData: keepPreviousData,
  })
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.record('organizations', id),
    queryFn: ({ signal }) => api<Organization>(`/organizations/${id}`, { signal }),
  })
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.record('contacts', id),
    queryFn: ({ signal }) => api<Contact>(`/contacts/${id}`, { signal }),
  })
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.record('deals', id),
    queryFn: ({ signal }) => api<DealDetails>(`/deals/${id}`, { signal }),
  })
}

export const TIMELINE_PAGE = 50

export function useTimeline(kind: 'contacts' | 'deals', id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam, signal }) =>
      api<Page<TimelineEntry>>(`/${kind}/${id}/timeline`, {
        params: { offset: pageParam, limit: TIMELINE_PAGE },
        signal,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, p) => sum + p.items.length, 0)
      return loaded < last.total ? loaded : undefined
    },
  })
}

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline,
    queryFn: ({ signal }) => api<Board>('/pipeline', { signal }),
  })
}

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: ({ signal }) => api<Dashboard>('/dashboard', { signal }),
  })
}

export function useIndustries() {
  return useQuery({
    queryKey: keys.industries,
    queryFn: ({ signal }) => api<string[]>('/industries', { signal }),
  })
}

export function useOptions(
  kind: 'organizations' | 'contacts',
  q: string,
  organizationId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: keys.options(kind, q, organizationId),
    queryFn: ({ signal }) =>
      api<Option[]>(`/${kind}/options`, { params: { q, organization_id: organizationId ?? null }, signal }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

/** A save (add, edit, delete). On success, every query is refreshed. */
export function useSave<TInput, TResult>(save: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: () => client.invalidateQueries(),
  })
}

export type { ContactRow }

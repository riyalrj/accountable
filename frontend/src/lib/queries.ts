// TanStack Query keys and hooks for every endpoint, and the queries each change refreshes.

import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { get } from './api'
import type { Query } from './api'
import type {
  Contact,
  ContactDeletePreview,
  ContactRow,
  Dashboard,
  Deal,
  DealDeletePreview,
  DealRow,
  ListPage,
  Meta,
  Organization,
  OrganizationDeletePreview,
  OrganizationRow,
  Pipeline,
  Timeline,
} from './types'

export const keys = {
  meta: ['meta'] as const,
  organizations: ['organizations'] as const,
  organizationList: (query: Query) => ['organizations', 'list', query] as const,
  organization: (id: number) => ['organizations', 'detail', id] as const,
  industries: ['organizations', 'industries'] as const,
  contacts: ['contacts'] as const,
  contactList: (query: Query) => ['contacts', 'list', query] as const,
  contact: (id: number) => ['contacts', 'detail', id] as const,
  deals: ['deals'] as const,
  dealList: (query: Query) => ['deals', 'list', query] as const,
  deal: (id: number) => ['deals', 'detail', id] as const,
  timelines: ['timeline'] as const,
  timeline: (kind: 'contacts' | 'deals', id: number) => ['timeline', kind, id] as const,
  deletePreview: (kind: string, id: number) => ['delete-preview', kind, id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
}

const CHANGEABLE = [keys.organizations, keys.contacts, keys.deals, keys.timelines, keys.pipeline, keys.dashboard]

/**
 * After any change to a record, every list, page, timeline, the board and the dashboard may show it.
 *
 * A fetch already on its way may have been answered before the change was saved. TanStack Query
 * reuses such a fetch, rather than starting another, when the query has no data of its own yet
 * (such as a new search still loading), so those are cancelled first and asked for again.
 */
export async function refreshAfterChange(client: QueryClient) {
  await Promise.all(CHANGEABLE.map((queryKey) => client.cancelQueries({ queryKey })))
  await Promise.all(CHANGEABLE.map((queryKey) => client.invalidateQueries({ queryKey })))
}

export function useRefresh() {
  const client = useQueryClient()
  return () => refreshAfterChange(client)
}

export function useMeta() {
  return useQuery({ queryKey: keys.meta, queryFn: () => get<Meta>('/meta'), staleTime: 60_000 })
}

export function useStageNames(): Record<string, string> {
  const { data } = useMeta()
  return Object.fromEntries((data?.stages ?? []).map((s) => [s.key, s.name]))
}

const list = { placeholderData: keepPreviousData }

export function useOrganizations(query: Query, enabled = true) {
  return useQuery({
    queryKey: keys.organizationList(query),
    queryFn: () => get<ListPage<OrganizationRow>>('/organizations', query),
    enabled,
    ...list,
  })
}

export function useOrganization(id: number) {
  return useQuery({ queryKey: keys.organization(id), queryFn: () => get<Organization>(`/organizations/${id}`) })
}

export function useIndustries() {
  return useQuery({ queryKey: keys.industries, queryFn: () => get<string[]>('/organizations/industries') })
}

export function useContacts(query: Query, enabled = true) {
  return useQuery({
    queryKey: keys.contactList(query),
    queryFn: () => get<ListPage<ContactRow>>('/contacts', query),
    enabled,
    ...list,
  })
}

export function useContact(id: number) {
  return useQuery({ queryKey: keys.contact(id), queryFn: () => get<Contact>(`/contacts/${id}`) })
}

export function useDeals(query: Query, enabled = true) {
  return useQuery({
    queryKey: keys.dealList(query),
    queryFn: () => get<ListPage<DealRow>>('/deals', query),
    enabled,
    ...list,
  })
}

export function useDeal(id: number) {
  return useQuery({ queryKey: keys.deal(id), queryFn: () => get<Deal>(`/deals/${id}`) })
}

export function useTimeline(kind: 'contacts' | 'deals', id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam }) => get<Timeline>(`/${kind}/${id}/timeline`, { offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.has_more ? pages.reduce((n, page) => n + page.items.length, 0) : undefined,
  })
}

export function useDeletePreview<T extends OrganizationDeletePreview | ContactDeletePreview | DealDeletePreview>(
  kind: 'organizations' | 'contacts' | 'deals',
  id: number | null,
) {
  return useQuery({
    queryKey: keys.deletePreview(kind, id ?? 0),
    queryFn: () => get<T>(`/${kind}/${id}/delete-preview`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  })
}

export function usePipeline() {
  return useQuery({ queryKey: keys.pipeline, queryFn: () => get<Pipeline>('/pipeline') })
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => get<Dashboard>('/dashboard') })
}

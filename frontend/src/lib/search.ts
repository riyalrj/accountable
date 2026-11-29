// What the organization and main contact fields search as you type.

import { get } from './api'
import type { ContactRow, ListPage, OrganizationRow, Ref } from './types'

const SUGGESTIONS = 10

export async function searchOrganizations(text: string): Promise<Ref[]> {
  const page = await get<ListPage<OrganizationRow>>('/organizations', { q: text, page_size: SUGGESTIONS })
  return page.items.map(({ id, name }) => ({ id, name }))
}

export function searchContactsAt(organizationId: number | null) {
  return async (text: string): Promise<Ref[]> => {
    if (organizationId === null) return []
    const page = await get<ListPage<ContactRow>>('/contacts', {
      q: text,
      organization_id: organizationId,
      page_size: SUGGESTIONS,
    })
    return page.items.map(({ id, name }) => ({ id, name }))
  }
}

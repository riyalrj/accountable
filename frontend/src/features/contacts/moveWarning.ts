import { useQuery } from '@tanstack/react-query'
import { get } from '../../lib/api'
import { plural } from '../../lib/format'
import { keys } from '../../lib/queries'
import type { Contact, DealRow, ListPage, Ref } from '../../lib/types'

/** Concern 4: the warning shown before a contact's organization is changed or removed. */
export function moveWarning(name: string, deals: number, organization: string): string {
  return `${name} is the main contact on ${plural(deals, 'deal')} at ${organization}. Saving removes them from those deals.`
}

/** The warning for the contact being edited, once their organization is changed, if they're the main contact on deals. */
export function useMoveWarning(
  open: boolean,
  contactId: number | null,
  contact: Contact | undefined,
  chosen: Ref | null,
): string | null {
  const original = contact?.organization ?? null
  const moving = contactId !== null && original !== null && chosen?.id !== original.id
  const theirDeals = useQuery({
    queryKey: keys.dealList({ contact_id: contactId, page_size: 1 }),
    queryFn: () => get<ListPage<DealRow>>('/deals', { contact_id: contactId, page_size: 1 }),
    enabled: open && moving,
  })
  const deals = theirDeals.data?.total ?? 0
  if (!moving || !contact || !original || deals === 0) return null
  return moveWarning(contact.name, deals, original.name)
}

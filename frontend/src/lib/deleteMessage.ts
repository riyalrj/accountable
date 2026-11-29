// The confirm text for each delete, built from its preview. A part whose count is zero is left out.

import type { ActivityType, ContactDeletePreview, DealDeletePreview, OrganizationDeletePreview } from './types'
import { formatDate, plural } from './format'

function list(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

function alsoDeletes(parts: string[]): string {
  return parts.length ? ` This also deletes ${list(parts)}.` : ''
}

export function organizationDeleteMessage(preview: OrganizationDeletePreview): string {
  const parts = [
    preview.contacts ? plural(preview.contacts, 'contact') : '',
    preview.deals ? plural(preview.deals, 'deal') : '',
    preview.activities ? plural(preview.activities, 'activity', 'activities') : '',
  ].filter(Boolean)
  return `Delete ${preview.name}?${alsoDeletes(parts)} This can't be undone.`
}

export function contactDeleteMessage(preview: ContactDeletePreview): string {
  const activities = preview.activities ? [plural(preview.activities, 'activity', 'activities')] : []
  let message = `Delete ${preview.name}?${alsoDeletes(activities)}`
  if (preview.deals && preview.organization) {
    const verb = preview.deals === 1 ? 'stays' : 'stay'
    message += ` Their ${plural(preview.deals, 'deal')} ${verb} with ${preview.organization.name}, with no main contact.`
  }
  return message
}

export function dealDeleteMessage(preview: DealDeletePreview): string {
  const activities = preview.activities ? [plural(preview.activities, 'activity', 'activities')] : []
  return `Delete ${preview.name}?${alsoDeletes(activities)}`
}

export function activityDeleteMessage(type: ActivityType, occurredAt: string): string {
  return `Delete this ${type} from ${formatDate(occurredAt)}?`
}

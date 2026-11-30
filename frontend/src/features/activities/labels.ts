import type { ActivityType, StageKey } from '../../lib/types'

export const TYPE_NAMES: Record<ActivityType, string> = { note: 'Note', call: 'Call', email: 'Email' }

/** "Moved from Proposal to Negotiation", or "Created at Qualified" for a new deal. */
export function stageChangeText(
  from: StageKey | null | undefined,
  to: StageKey,
  names: Record<string, string>,
): string {
  if (!from) return `Created at ${names[to] ?? to}`
  return `Moved from ${names[from] ?? from} to ${names[to] ?? to}`
}

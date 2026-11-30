/** "No deals match 'acme'." or "No deals yet." */
export function emptyMessage(plural: string, q: string, filtered = false): string {
  if (q) return `No ${plural} match '${q}'.`
  if (filtered) return `No ${plural} match these filters.`
  return `No ${plural} yet.`
}

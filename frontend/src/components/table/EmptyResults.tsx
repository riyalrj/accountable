/** "No deals match 'acme'." with a Clear search button (spec 3.7). */
export function EmptyResults({
  plural,
  q,
  filtered,
  onClearSearch,
  onClearFilters,
}: {
  plural: string
  q: string
  filtered: boolean
  onClearSearch: () => void
  onClearFilters: () => void
}) {
  if (q) {
    return (
      <div className="py-10 text-center">
        <p className="font-medium">
          No {plural} match '{q}'.
        </p>
        <button type="button" className="btn btn-quiet btn-sm mt-3" onClick={onClearSearch}>
          Clear search
        </button>
      </div>
    )
  }
  if (filtered) {
    return (
      <div className="py-10 text-center">
        <p className="font-medium">No {plural} match this filter.</p>
        <button type="button" className="btn btn-quiet btn-sm mt-3" onClick={onClearFilters}>
          Show all {plural}
        </button>
      </div>
    )
  }
  return <p className="py-10 text-center font-medium">No {plural} yet.</p>
}

/** What the polite live region says after each search or filter. */
export function resultText(plural: string, singular: string, total: number): string {
  if (total === 0) return `No ${plural} found.`
  return `${total.toLocaleString('en-US')} ${total === 1 ? singular : plural} found`
}

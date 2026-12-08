import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGE_SIZES, rangeText, type PageSize } from '../../lib/tableState'

/** "1-25 of 2,431", with 25, 50 or 100 rows a page (R-TAB-2). */
export function Pager({
  page,
  size,
  total,
  onPage,
  onSize,
}: {
  page: number
  size: PageSize
  total: number
  onPage: (page: number) => void
  onSize: (size: PageSize) => void
}) {
  const last = Math.max(1, Math.ceil(total / size))
  return (
    <div className="mt-4 flex flex-wrap items-center justify-end gap-x-6 gap-y-2 text-sm text-ink-muted">
      <label className="flex items-center gap-2">
        Rows per page
        <select
          className="field-input h-9 w-auto pr-8 text-ink"
          value={size}
          onChange={(event) => onSize(Number(event.target.value) as PageSize)}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <span className="num text-ink" data-testid="range">
        {rangeText(page, size, total)}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next page"
          disabled={page >= last}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

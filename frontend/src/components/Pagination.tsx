import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

type Props = {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  /** What the rows are, for screen readers: "organizations". */
  label: string
}

export function Pagination({ page, pageSize, total, onPage, label }: Props) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  const lastPage = Math.max(1, Math.ceil(total / pageSize))
  return (
    <nav aria-label={`Pages of ${label}`} className="mt-3 flex items-center justify-between gap-4">
      <p className="text-[13px] text-ink-muted" aria-live="polite">
        <span className="num">
          {first}-{last}
        </span>{' '}
        of <span className="num">{total}</span>
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </Button>
        <Button size="sm" onClick={() => onPage(page + 1)} disabled={page >= lastPage}>
          Next
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </nav>
  )
}

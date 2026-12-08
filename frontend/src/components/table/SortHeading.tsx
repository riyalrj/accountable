import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

/** A heading that sorts: a button inside a th with aria-sort (spec 3.9). */
export function SortHeading({
  label,
  sorted,
  align,
  onSort,
}: {
  label: string
  sorted: false | 'asc' | 'desc'
  align?: 'right'
  onSort: () => void
}) {
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      onClick={onSort}
      className={`inline-flex items-center gap-1.5 rounded-md border-0 bg-transparent p-0 text-xs font-semibold ${
        sorted ? 'text-ink' : 'text-ink-muted'
      } ${align === 'right' ? 'flex-row-reverse' : ''} hover:text-ink`}
    >
      {label}
      <Icon size={13} aria-hidden="true" className={sorted ? '' : 'opacity-60'} />
    </button>
  )
}

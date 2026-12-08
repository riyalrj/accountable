import { Pencil, Trash2 } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { useParams } from 'react-router'

/** The record id from the address, or null when it isn't a number. */
export function useRecordId(): number | null {
  const { id } = useParams()
  const value = Number(id)
  return Number.isInteger(value) && value > 0 ? value : null
}

export const BandEdit = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<'button'>>(
  function BandEdit(props, ref) {
    return (
      <button ref={ref} type="button" className="btn btn-on-dark" {...props}>
        <Pencil size={16} aria-hidden="true" />
        Edit
      </button>
    )
  },
)

export const BandDelete = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<'button'>>(
  function BandDelete(props, ref) {
    return (
      <button ref={ref} type="button" className="btn btn-danger" {...props}>
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>
    )
  },
)

/** Details as a list of label and value pairs. */
export function Details({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,auto)_minmax(0,1fr)] gap-x-6 gap-y-3 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-ink-muted">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Loading({ what }: { what: string }) {
  return <p className="panel text-ink-muted">Loading the {what}...</p>
}

import type { ReactNode } from 'react'

/** Label and value pairs in a record's details panel. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-3">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[13px] text-ink-muted">{label}</dt>
          <dd className="min-w-0 break-words">{value ?? <span className="text-ink-muted">None</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

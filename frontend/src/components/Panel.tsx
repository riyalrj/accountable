import { useId } from 'react'
import type { ReactNode } from 'react'

type Props = {
  title?: ReactNode
  /** Small text on the right of the heading. */
  sub?: ReactNode
  className?: string
  children: ReactNode
}

export function Panel({ title, sub, className = '', children }: Props) {
  const headingId = useId()
  return (
    <section
      className={`min-w-0 rounded-panel bg-panel px-[22px] py-5 shadow-panel ${className}`}
      aria-labelledby={title ? headingId : undefined}
    >
      {(title || sub) && (
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          {title && (
            <h2 id={headingId} className="text-heading font-semibold">
              {title}
            </h2>
          )}
          {sub && <div className="text-[13px] text-ink-muted">{sub}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

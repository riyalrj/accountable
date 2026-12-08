import type { ReactNode } from 'react'

/** A white panel with a title, an optional subtitle and something on the right. */
export function Panel({
  title,
  titleId,
  sub,
  aside,
  children,
  className = '',
  headingLevel = 2,
}: {
  title?: ReactNode
  titleId?: string
  sub?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
  headingLevel?: 2 | 3
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <section className={`panel ${className}`} aria-labelledby={title ? titleId : undefined}>
      {(title || aside) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && (
              <Heading id={titleId} className="panel-title" tabIndex={-1}>
                {title}
              </Heading>
            )}
            {sub && <p className="panel-sub">{sub}</p>}
          </div>
          {aside && <div className="text-right">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

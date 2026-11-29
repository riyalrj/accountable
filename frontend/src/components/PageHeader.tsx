import type { ReactNode } from 'react'

type Props = {
  title: ReactNode
  /** Short text beside the title, such as the date or a count. */
  aside?: ReactNode
  /** Shows the aside as the Instrument Serif accent line, used once per screen at most. */
  accent?: boolean
  /** A badge beside the title, such as a record's status. */
  badge?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ title, aside, accent = false, badge, actions }: Props) {
  return (
    <div className="mb-[18px] flex min-h-11 items-center justify-between gap-6">
      <div className="flex min-w-0 items-baseline gap-4">
        <h1 className="text-title font-semibold tracking-[-0.01em]">{title}</h1>
        {badge && <span className="self-center">{badge}</span>}
        {aside != null && (
          <p className={accent ? 'font-serif text-accent text-ink-muted' : 'text-[13px] text-ink-muted'}>{aside}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

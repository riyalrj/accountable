import type { ReactNode } from 'react'

/** The Midnight band at the top of every page: the title and the main action. */
export function Band({
  title,
  actions,
  children,
  className = '',
  padding = 'px-8 py-6',
}: {
  title: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  padding?: string
}) {
  return (
    <header className={`band on-dark ${padding} ${className}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="mr-auto min-w-0">{title}</div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      {children}
    </header>
  )
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{children}</h1>
}

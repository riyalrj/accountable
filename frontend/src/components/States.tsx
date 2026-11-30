import { Link } from 'react-router'
import type { ReactNode } from 'react'

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-card bg-row-alt px-4 py-8 text-center text-ink-muted">{children}</p>
}

export function NotFound({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-panel bg-panel px-8 py-10 text-center shadow-panel">
      <h1 className="text-heading font-semibold">This record no longer exists</h1>
      <p className="mt-2 text-ink-muted">It may have been deleted.</p>
      <Link
        to={backTo}
        className="mt-5 inline-flex h-10 items-center rounded-card bg-mist-fill px-4 font-semibold hover:bg-mist"
      >
        {backLabel}
      </Link>
    </div>
  )
}

export function PageNotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-panel bg-panel px-8 py-10 text-center shadow-panel">
      <h1 className="text-heading font-semibold">There's no page at this address</h1>
      <Link
        to="/"
        className="mt-5 inline-flex h-10 items-center rounded-card bg-mist-fill px-4 font-semibold hover:bg-mist"
      >
        Go to the dashboard
      </Link>
    </div>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" className="py-8 text-center text-ink-muted">
      {label}
    </p>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-card bg-raspberry-tint px-4 py-4">
      Couldn't load this. Check that Accountable is still running, then{' '}
      <button type="button" onClick={onRetry} className="font-semibold underline">
        try again
      </button>
      .
    </div>
  )
}

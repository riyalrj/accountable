import { Link } from 'react-router'
import { formatDate, money } from '../lib/format'
import type { Deal } from '../lib/types'
import { LateTag, StageTag } from './Tag'

/** Deals linked to an organization or contact, for their pages. */
export function DealList({ deals, show }: { deals: Deal[]; show: 'organization' | 'contact' }) {
  if (deals.length === 0) return <p className="text-sm text-ink-muted">No deals yet.</p>
  return (
    <ul className="grid gap-1">
      {deals.map((deal) => (
        <li key={deal.id} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-page">
          <div className="min-w-0">
            <Link to={`/deals/${deal.id}`} className="font-semibold no-underline hover:underline">
              {deal.name}
            </Link>
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
              <StageTag stage={deal.stage} />
              {deal.is_late && <LateTag />}
              <span className={deal.is_late ? 'font-semibold text-raspberry-strong' : ''}>
                {formatDate(deal.close_date)}
              </span>
              {show === 'contact' && <span>{deal.contact_name ?? 'No main contact'}</span>}
              {show === 'organization' && <span>{deal.organization_name ?? 'No organization'}</span>}
            </p>
          </div>
          <span className="num flex-none font-semibold">{money(deal.value)}</span>
        </li>
      ))}
    </ul>
  )
}

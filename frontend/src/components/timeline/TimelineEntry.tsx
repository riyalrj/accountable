import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../dialogs/ConfirmDelete'
import { DeleteButton, EditButton } from '../table/RowActions'
import { formatDateTime, todayIso } from '../../lib/format'
import { stageName } from '../../lib/stages'
import type { TimelineEntry as Entry } from '../../lib/types'
import { ActivityDialog } from './ActivityDialog'
import { followUpText } from './followUp'
import { EntryIcon, TYPE_NAMES } from './icons'
import { useMarkDone } from './markDone'

function DealName({ deal }: { deal: Entry['deal'] }) {
  if (!deal) return null
  if (deal.id === null) return <strong>{deal.name}</strong>
  return (
    <Link to={`/deals/${deal.id}`} className="font-semibold no-underline hover:underline">
      {deal.name}
    </Link>
  )
}

function EntryTitle({ entry }: { entry: Entry }) {
  if (entry.kind === 'stage_change') {
    return (
      <>
        Moved from {stageName(entry.from ?? '')} to {stageName(entry.to ?? '')}
      </>
    )
  }
  if (entry.kind === 'status_change') {
    return (
      <>
        Became a customer when <DealName deal={entry.deal} /> was won
      </>
    )
  }
  return <span className="font-semibold">{TYPE_NAMES[entry.type ?? 'note']}</span>
}

/** The follow-up date, overdue or done, with Mark done until it's done. */
function FollowUp({ entry, label }: { entry: Entry; label: string }) {
  const markDone = useMarkDone()
  if (entry.kind !== 'activity' || !entry.follow_up_date) return null
  const followUp = followUpText(entry.follow_up_date, Boolean(entry.done), todayIso())
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <span
        className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${
          entry.done ? 'text-sea-green-text' : followUp.overdue ? 'text-raspberry-strong' : 'text-ink-muted'
        }`}
      >
        {entry.done && <Check size={14} aria-hidden="true" />}
        {followUp.text}
      </span>
      {!entry.done && (
        <button
          type="button"
          className="btn btn-quiet btn-sm"
          disabled={markDone.isPending}
          onClick={() => markDone.mutate(entry.id)}
          aria-label={`Mark done: ${label}`}
        >
          <Check size={14} aria-hidden="true" />
          Mark done
        </button>
      )}
    </div>
  )
}

/** One timeline entry: icon, title line, description, date and time.
 * Activities have Edit and Delete; automatic entries have neither (spec 3.7). */
export function TimelineEntry({ entry, onContactPage }: { entry: Entry; onContactPage: boolean }) {
  const label = entry.description ? entry.description.slice(0, 60) : 'activity'

  return (
    <li className="grid grid-cols-[34px_minmax(0,1fr)] gap-3 py-3">
      <EntryIcon entry={entry} />
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm leading-snug">
              <EntryTitle entry={entry} />
            </p>
            {entry.kind === 'activity' && onContactPage && entry.deal && (
              <p className="text-[13px] text-ink-muted">
                On deal: <DealName deal={entry.deal} />
              </p>
            )}
          </div>
          {entry.kind === 'activity' && (
            <div className="-mt-1 flex flex-none">
              <ActivityDialog entry={entry} trigger={<EditButton name={`activity: ${label}`} />} />
              <ConfirmDelete
                kind="activity"
                id={entry.id}
                name={label}
                trigger={<DeleteButton name={`activity: ${label}`} />}
              />
            </div>
          )}
        </div>
        {entry.description && <p className="mt-0.5 text-sm whitespace-pre-line">{entry.description}</p>}
        <p className="mt-1 text-xs text-ink-muted">{formatDateTime(entry.at)}</p>
        <FollowUp entry={entry} label={label} />
      </div>
    </li>
  )
}

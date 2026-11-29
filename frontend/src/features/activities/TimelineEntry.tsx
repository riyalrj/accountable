import { ArrowRightLeft, FileText, Mail, Pencil, Phone, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { OverdueBadge } from '../../components/Badge'
import { Checkbox } from '../../components/Checkbox'
import { dueText, formatDate, formatDateTime } from '../../lib/format'
import { STAGE_STYLE } from '../../lib/stageStyle'
import type { ActivityType, Ref, StageKey, TimelineItem } from '../../lib/types'
import { TYPE_NAMES } from './ActivityForm'

export const TYPE_ICONS: Record<ActivityType, LucideIcon> = { note: FileText, call: Phone, email: Mail }

/** "Moved from Proposal to Negotiation", or "Created at Qualified" for a new deal. */
export function stageChangeText(from: StageKey | null | undefined, to: StageKey, names: Record<string, string>): string {
  if (!from) return `Created at ${names[to] ?? to}`
  return `Moved from ${names[from] ?? from} to ${names[to] ?? to}`
}

export function TypeIcon({ item, size = 'md' }: { item: TimelineItem; size?: 'md' | 'sm' }) {
  const box = size === 'md' ? 'size-[30px]' : 'size-7'
  if (item.kind === 'stage_change') {
    return (
      <span
        aria-hidden="true"
        className={`grid ${box} shrink-0 place-items-center rounded-lg`}
        style={{ background: STAGE_STYLE[item.to_stage ?? 'new'].tint }}
      >
        <ArrowRightLeft className="size-[15px]" />
      </span>
    )
  }
  const Icon = TYPE_ICONS[item.type ?? 'note']
  return (
    <span aria-hidden="true" className={`grid ${box} shrink-0 place-items-center rounded-lg bg-mist-fill`}>
      <Icon className="size-[15px]" />
    </span>
  )
}

type Props = {
  item: TimelineItem
  stageNames: Record<string, string>
  /** On a contact's timeline, entries from a deal are labelled with the deal's name. */
  showDeal: boolean
  onEdit: (item: TimelineItem) => void
  onDelete: (item: TimelineItem) => void
  onToggleDone: (item: TimelineItem, done: boolean) => void
}

function DealLink({ deal }: { deal: Ref }) {
  return (
    <Link to={`/deals/${deal.id}`} className="font-medium text-cerulean-ink hover:underline">
      {deal.name}
    </Link>
  )
}

export function TimelineEntry({ item, stageNames, showDeal, onEdit, onDelete, onToggleDone }: Props) {
  if (item.kind === 'stage_change') {
    return (
      <li className="grid grid-cols-[30px_1fr] gap-3 py-2">
        <TypeIcon item={item} />
        <div className="min-w-0">
          <p className="font-medium">{stageChangeText(item.from_stage, item.to_stage!, stageNames)}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-ink-muted">
            <span className="sr-only">Stage change</span>
            {showDeal && item.deal && <DealLink deal={item.deal} />}
            <span>{formatDateTime(item.at)}</span>
          </p>
        </div>
      </li>
    )
  }

  const type = item.type ?? 'note'
  return (
    <li className="grid grid-cols-[30px_1fr_auto] gap-3 py-2">
      <TypeIcon item={item} />
      <div className="min-w-0">
        <p className="font-medium break-words">{item.description}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-muted">
          <span className="font-medium text-ink">{TYPE_NAMES[type]}</span>
          {showDeal && item.deal && <DealLink deal={item.deal} />}
          <span>{formatDateTime(item.at)}</span>
        </p>
        {item.follow_up_date && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
            <Checkbox
              checked={Boolean(item.done)}
              onCheckedChange={(done) => onToggleDone(item, done)}
              label={`Mark done: ${item.description}`}
            />
            <span className={item.done ? 'text-ink-muted line-through' : ''}>
              Follow-up {formatDate(item.follow_up_date)}
            </span>
            {item.done ? (
              <span className="text-ink-muted">Done</span>
            ) : item.overdue ? (
              <>
                <OverdueBadge />
                <span className="font-semibold text-raspberry-ink">{dueText(item.due_in_days ?? 0)}</span>
              </>
            ) : (
              <span className="text-ink-muted">{dueText(item.due_in_days ?? 0)}</span>
            )}
          </div>
        )}
      </div>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => onEdit(item)}
          aria-label={`Edit ${TYPE_NAMES[type].toLowerCase()}: ${item.description}`}
          title="Edit"
          className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-mist-fill hover:text-ink"
        >
          <Pencil aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          aria-label={`Delete ${TYPE_NAMES[type].toLowerCase()}: ${item.description}`}
          title="Delete"
          className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-raspberry-tint hover:text-raspberry-ink"
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      </div>
    </li>
  )
}

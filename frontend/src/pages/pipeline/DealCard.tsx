import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { memo, useCallback } from 'react'
import { Link } from 'react-router'
import { LateTag } from '../../components/Tag'
import { formatDate, money } from '../../lib/format'
import type { MenuAction } from '../../lib/pipelineMoves'
import type { Deal } from '../../lib/types'
import { CardMenu } from './CardMenu'

interface BodyProps {
  deal: Deal
  isFirst: boolean
  isLast: boolean
  onMove: (dealId: number, action: MenuAction) => void
  /** The lifted copy that follows the pointer: no links or buttons. */
  overlay?: boolean
}

/** What a card shows: value and probability, name, organization and contact,
 * then the close date and the actions button (plan, phase 6). Memoized, so a
 * drag re-renders only the sortable wrapper (plan risk 3). */
export const CardBody = memo(function CardBody({ deal, isFirst, isLast, onMove, overlay }: BodyProps) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-1.5">
        <span className="num text-[17px] font-semibold">{money(deal.value)}</span>
        <span className="num text-xs text-ink-muted">{deal.probability}%</span>
      </div>
      {overlay ? (
        <span className="mt-1.5 block text-sm leading-[1.3] font-semibold">{deal.name}</span>
      ) : (
        <Link
          to={`/deals/${deal.id}`}
          draggable={false}
          className="mt-1.5 block text-sm leading-[1.3] font-semibold no-underline hover:underline"
        >
          {deal.name}
        </Link>
      )}
      <p className="mt-[3px] text-[13px] leading-[1.4] text-ink-muted">
        <span className="block truncate">{deal.organization_name ?? 'No organization'}</span>
        <span className="block truncate">{deal.contact_name ?? 'No main contact'}</span>
      </p>
      <div className="mt-1.5 flex min-h-7 items-center justify-between gap-1.5">
        <span
          className={`flex items-center gap-1.5 text-[13px] ${deal.is_late ? 'font-semibold text-raspberry-strong' : 'text-ink-muted'}`}
        >
          {deal.is_late && <LateTag />}
          {formatDate(deal.close_date)}
        </span>
        {!overlay && (
          <CardMenu
            dealId={deal.id}
            name={deal.name}
            stage={deal.stage}
            isFirst={isFirst}
            isLast={isLast}
            onMove={onMove}
          />
        )}
      </div>
    </>
  )
})

const CARD = 'rounded-card bg-panel px-3 pt-3 pb-2 shadow-card'

interface SortableProps extends Omit<BodyProps, 'overlay'> {
  /** The card's place in its whole column, which is only partly drawn. */
  index: number
  total: number
  /** Tells the column the card's height. */
  measure: (node: HTMLLIElement | null) => void
}

/** A card that can be dragged with the mouse, or picked up with Space and
 * moved with the arrow keys (R-PIPE-2, R-PIPE-5). The card itself takes the
 * keys; its link and button inside work as usual. */
export function SortableCard({ index, total, measure, ...props }: SortableProps) {
  const { deal } = props
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { type: 'card' },
    attributes: { role: 'group', roleDescription: 'deal card' },
  })
  const ref = useCallback(
    (node: HTMLLIElement | null) => {
      setNodeRef(node)
      measure(node)
    },
    [setNodeRef, measure],
  )
  return (
    <li
      ref={ref}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? 'opacity-40' : undefined}
      data-deal-id={deal.id}
      data-index={index}
      aria-posinset={index + 1}
      aria-setsize={total}
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${deal.name}, ${money(deal.value)}`}
        className={`${CARD} cursor-grab focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cerulean-strong ${
          isDragging ? 'outline-2 outline-dashed outline-ink-muted/40' : ''
        }`}
      >
        <CardBody {...props} />
      </div>
    </li>
  )
}

/** The lifted card that follows the pointer while dragging. */
export function OverlayCard({ deal }: { deal: Deal }) {
  return (
    <div className={`${CARD} cursor-grabbing shadow-lifted`}>
      <CardBody deal={deal} isFirst={false} isLast={false} onMove={noMove} overlay />
    </div>
  )
}

function noMove() {}

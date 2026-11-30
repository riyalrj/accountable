import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { LateBadge } from '../../components/Badge'
import { formatDate, money } from '../../lib/format'
import type { Card } from '../../lib/types'

export function DealCardBody({ card }: { card: Card }) {
  return (
    <>
      <div className="leading-[1.3] font-semibold">{card.name}</div>
      <div className="text-[12.5px] text-ink-muted">{card.organization.name}</div>
      <div className="mt-2 mb-1 flex items-center justify-between gap-1.5">
        <span className="num text-[15px] font-semibold">{money(card.value)}</span>
        {card.late && <LateBadge small />}
      </div>
      <div className="flex items-center gap-1.5 text-small text-ink-muted">
        <span aria-hidden="true" className="icon-mask icon-calendar" />
        <span>{formatDate(card.close_date)}</span>
      </div>
      <div className={`mt-0.5 flex items-center gap-1.5 text-small text-ink-muted ${card.contact ? '' : 'italic'}`}>
        <span aria-hidden="true" className="icon-mask icon-user" />
        <span>{card.contact?.name ?? 'No main contact'}</span>
      </div>
    </>
  )
}

const CARD = 'block w-full rounded-card bg-panel px-[11px] py-2.5 text-left shadow-card'

export function SortableDealCard({ card }: { card: Card }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id })
  const open = () => navigate(`/deals/${card.id}`)

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Enter opens the deal. Space picks the card up, through dnd-kit's keyboard sensor.
    if (event.key === 'Enter') {
      event.preventDefault()
      open()
      return
    }
    listeners?.onKeyDown?.(event)
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // The same as dnd-kit's attributes. Written out, they show the linter that the card is a button.
      role="button"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={open}
      data-deal-id={card.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${CARD} card-lazy cursor-pointer hover:shadow-md ${isDragging ? 'opacity-40' : ''}`}
    >
      <DealCardBody card={card} />
    </div>
  )
}

export function DragOverlayCard({ card }: { card: Card }) {
  return (
    <div className={`${CARD} cursor-grabbing shadow-xl ring-2 ring-cerulean-ink`}>
      <DealCardBody card={card} />
    </div>
  )
}

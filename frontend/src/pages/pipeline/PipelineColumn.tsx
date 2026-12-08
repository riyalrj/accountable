import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Plus } from 'lucide-react'
import { memo, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { money } from '../../lib/format'
import type { MenuAction } from '../../lib/pipelineMoves'
import { stage as stageInfo } from '../../lib/stages'
import type { Column, StageKey } from '../../lib/types'
import { DealForm } from '../deals/DealForm'
import { SortableCard } from './DealCard'
import { columnId, type ColumnData } from './dnd'

/** Scrolls a column to a card by its position, so a card outside the drawn
 * part of a long column can take focus. One per column, set by the column. */
export type Scrollers = Map<StageKey, (index: number) => void>

// A card's usual height, until it's measured; the gap and padding match the
// list's gap-2.5 and the 4px padding above and below the cards.
const CARD_ESTIMATE = 142
const CARD_GAP = 10
const LIST_PADDING = 4

/** One stage: its heading in the stage color, its totals, Add deal, and its
 * cards in order (R-PIPE-1). Won and Lost show the last 90 days, with a link
 * to the older ones (R-PIPE-6).
 *
 * Only the cards in view, and a few either side, are drawn; padding above and
 * below stands in for the rest (R-PERF-2). Every card stays in the sortable
 * list, so positions and announcements count the whole column. */
export const PipelineColumn = memo(function PipelineColumn({
  column,
  onMove,
  scrollers,
}: {
  column: Column
  onMove: (dealId: number, action: MenuAction) => void
  scrollers: Scrollers
}) {
  const info = stageInfo(column.stage)
  const data: ColumnData = { type: 'column', count: column.cards.length }
  const { setNodeRef } = useDroppable({ id: columnId(column.stage), data })
  const ids = column.cards.map((c) => c.id)
  const headingId = `column-${column.stage}`

  const scrollRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: column.cards.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => CARD_ESTIMATE,
    getItemKey: (index) => column.cards[index].id,
    gap: CARD_GAP,
    paddingStart: LIST_PADDING,
    paddingEnd: LIST_PADDING,
    overscan: 6,
  })
  useEffect(() => {
    scrollers.set(column.stage, (index) => virtualizer.scrollToIndex(index, { align: 'auto' }))
    return () => {
      scrollers.delete(column.stage)
    }
  }, [scrollers, column.stage, virtualizer])
  const drawn = virtualizer.getVirtualItems()
  const above = drawn.length > 0 ? drawn[0].start : LIST_PADDING
  const below = drawn.length > 0 ? virtualizer.getTotalSize() - drawn[drawn.length - 1].end : LIST_PADDING

  return (
    <section ref={setNodeRef} aria-labelledby={headingId} className="flex min-h-0 flex-col" data-stage={column.stage}>
      <h2
        id={headingId}
        className="flex h-[38px] flex-none items-center justify-between rounded-[10px] px-3 text-[15px] font-bold"
        style={{ background: info.fill, color: info.onFill }}
      >
        {info.name}
        <span className="num text-[13px]">
          {column.count}
          <span className="sr-only"> {column.count === 1 ? 'deal' : 'deals'}</span>
        </span>
      </h2>
      <p className="flex flex-none items-baseline justify-between gap-1.5 px-1 pt-2">
        <span className="num text-[15px] font-semibold" data-testid={`value-${column.stage}`}>
          {money(column.value)}
        </span>
        <small className="text-xs text-ink-muted">
          {info.open ? `${money(column.expected)} expected` : 'Last 90 days'}
        </small>
      </p>
      <DealForm
        stage={column.stage}
        trigger={
          <button
            type="button"
            className="my-2 flex h-8 flex-none items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-semibold text-ink-muted hover:bg-panel hover:text-ink"
            aria-label={`Add deal in ${info.name}`}
          >
            <Plus size={14} aria-hidden="true" />
            Add deal
          </button>
        }
      />
      <SortableContext id={column.stage} items={ids} strategy={verticalListSortingStrategy}>
        {/* The padding that stands in for the cards not drawn sits on the
            list inside this box, since a box can't be shorter than its own
            padding. */}
        <div ref={scrollRef} className="-mx-1 min-h-[80px] flex-1 overflow-y-auto [overflow-anchor:none]">
          <ul
            className="grid grid-cols-1 content-start gap-2.5 px-1"
            style={{ paddingTop: above, paddingBottom: below }}
            aria-label={`${info.name} deals`}
          >
            {drawn.map(({ index }) => {
              const deal = column.cards[index]
              return (
                <SortableCard
                  key={deal.id}
                  deal={deal}
                  index={index}
                  total={ids.length}
                  measure={virtualizer.measureElement}
                  isFirst={index === 0}
                  isLast={index === ids.length - 1}
                  onMove={onMove}
                />
              )
            })}
            {column.cards.length === 0 && (
              <li className="rounded-card border-2 border-dashed border-ink/10 px-3 py-6 text-center text-[13px] text-ink-muted">
                No deals
              </li>
            )}
          </ul>
        </div>
      </SortableContext>
      {column.hidden > 0 && (
        <p className="flex-none px-1 pt-2 text-[13px]">
          <Link to={`/deals?stage=${column.stage}`} className="font-semibold text-cerulean-strong">
            See {column.hidden} older {column.hidden === 1 ? 'deal' : 'deals'}
          </Link>
        </p>
      )}
    </section>
  )
})

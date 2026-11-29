import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useId } from 'react'
import { money } from '../../lib/format'
import { STAGE_STYLE } from '../../lib/stageStyle'
import type { Card, Column as ColumnData, StageKey } from '../../lib/types'
import { SortableDealCard } from './DealCard'

export const columnId = (stage: StageKey) => `column:${stage}`
export const isColumnId = (id: unknown): id is string => typeof id === 'string' && id.startsWith('column:')
export const stageOfColumnId = (id: string) => id.slice('column:'.length) as StageKey

type Props = {
  column: ColumnData
  name: string
  /** The cards in their order, which can differ from the column's while a card is being moved. */
  cards: Card[]
  onAddDeal: (stage: StageKey) => void
}

export function Column({ column, name, cards, onAddDeal }: Props) {
  const headingId = useId()
  const { setNodeRef } = useDroppable({ id: columnId(column.stage) })
  const swatch = STAGE_STYLE[column.stage]
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-h-0 min-w-[172px] flex-col rounded-panel px-2 pt-3"
      style={{ background: swatch.tint }}
    >
      <header className="px-1.5 pt-0.5 pb-2.5">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2 rounded-full" style={{ background: swatch.fill }} />
          <h2 id={headingId} className="text-body font-semibold">
            {name}
          </h2>
          <span className="num ml-auto rounded-full bg-panel px-2 text-small font-medium">
            {column.count}
            <span className="sr-only"> deals</span>
          </span>
        </div>
        <p className="num mt-2 text-[20px] leading-7 font-semibold tracking-[-0.02em]">
          <span className="sr-only">Total </span>
          {money(column.value)}
        </p>
        <p className="text-small">
          {column.closed_window_days ? (
            `Closed in the last ${column.closed_window_days} days`
          ) : (
            <>
              <span className="num">{money(column.expected)}</span> expected
            </>
          )}
        </p>
      </header>
      <button
        type="button"
        onClick={() => onAddDeal(column.stage)}
        aria-label={`Add deal in ${name}`}
        className="mb-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-white/70 text-[13px] font-medium hover:bg-white"
      >
        <Plus aria-hidden="true" className="size-3.5" />
        Add deal
      </button>
      <SortableContext id={column.stage} items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          role="list"
          aria-label={`${name} deals`}
          className="thin-scroll flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto pb-3"
        >
          {cards.map((card) => (
            <div role="listitem" key={card.id}>
              <SortableDealCard card={card} />
            </div>
          ))}
        </div>
      </SortableContext>
    </section>
  )
}

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { StageBar } from '../../components/charts/StageBar'
import { Band, PageTitle } from '../../components/layout/Band'
import { count, money } from '../../lib/format'
import { applyMove, beforeIdAt, findCard, menuMove, moveAnnouncement, type MenuAction } from '../../lib/pipelineMoves'
import { OPEN_STAGES, stageName } from '../../lib/stages'
import type { Board, StageKey } from '../../lib/types'
import { DealForm } from '../deals/DealForm'
import { OverlayCard } from './DealCard'
import { PipelineColumn, type Scrollers } from './PipelineColumn'
import { boardKeyboardCoordinates, stageOfColumn } from './dnd'
import { useBoard } from './useBoard'

interface Preview {
  stage: StageKey
  beforeId: number | null
}

const INSTRUCTIONS =
  'To pick up a deal card, press Space. Use the arrow keys to move it up and down, or to another column. Press Space again to drop it, or Escape to cancel.'

function stageOf(board: Board | undefined, id: UniqueIdentifier): StageKey | null {
  if (!board) return null
  return stageOfColumn(id) ?? (typeof id === 'number' ? (findCard(board, id)?.column.stage ?? null) : null)
}

function sameOrder(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

/** The pipeline board (R-PIPE-1 to R-PIPE-7). */
export function PipelinePage() {
  const { board, move, query } = useBoard()
  const [activeId, setActiveId] = useState<number | null>(null)
  // While a card is dragged over another column, it's shown there at once,
  // with that stage's probability and the new totals.
  const [preview, setPreview] = useState<Preview | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const shown = useMemo(
    () =>
      board && activeId !== null && preview
        ? applyMove(board, activeId, preview.stage, preview.beforeId, board.today)
        : board,
    [board, activeId, preview],
  )
  // The boards as last drawn, for dnd-kit's callbacks, which it keeps between
  // renders.
  const boardRef = useRef(board)
  const shownRef = useRef(shown)
  useLayoutEffect(() => {
    boardRef.current = board
    shownRef.current = shown
  }, [board, shown])
  const lastOverId = useRef<UniqueIdentifier | null>(null)
  const recentlyMoved = useRef(false)
  const lastDrop = useRef<string | null>(null)
  const lastAnnouncedOver = useRef<UniqueIdentifier | null>(null)
  const focusAfter = useRef<number | null>(null)
  // Each column adds its scroll function here once its list is drawn.
  const [scrollers] = useState<Scrollers>(() => new Map())

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      recentlyMoved.current = false
    })
    return () => cancelAnimationFrame(frame)
  }, [preview])

  // After a move from the actions menu, focus goes back to the card's
  // actions button, wherever the card now is (plan, phase 6). Its column
  // scrolls to it first, as only the cards in view are drawn.
  useEffect(() => {
    const id = focusAfter.current
    if (id === null || !board) return
    focusAfter.current = null
    const found = findCard(board, id)
    if (found) scrollers.get(found.column.stage)?.(found.index)
    // Not cancelled when the board changes again: the server's reply often
    // comes before the card is drawn.
    let tries = 0
    const focusWhenDrawn = () => {
      const button = document.querySelector<HTMLElement>(`[data-actions-for="${id}"]`)
      if (button) button.focus()
      else if (++tries < 30) requestAnimationFrame(focusWhenDrawn)
    }
    requestAnimationFrame(focusWhenDrawn)
  }, [board, scrollers])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter', 'Tab'] },
    }),
  )

  /** The column under the pointer (or the lifted card); within a column with
   * cards, the nearest card. Keeps the last target while between columns. */
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    // Find the column first, testing only the six columns, then the closest
    // card in it. Testing every card's rect cost about 170 ms a step on a
    // board of 1,000 cards, since each rect read adjusts for scrolling
    // (R-PERF-2).
    const columns = {
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => stageOfColumn(c.id) !== null),
    }
    const pointer = pointerWithin(columns)
    const hits = pointer.length > 0 ? pointer : rectIntersection(columns)
    let overId = getFirstCollision(hits, 'id')
    if (overId != null) {
      const stage = stageOfColumn(overId)
      const column = stage ? shownRef.current?.columns.find((c) => c.stage === stage) : undefined
      if (column && column.cards.length > 0) {
        const ids = new Set<UniqueIdentifier>(column.cards.map((c) => c.id))
        overId =
          closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => ids.has(c.id)) })[0]
            ?.id ?? overId
      }
      lastOverId.current = overId
      return [{ id: overId }]
    }
    if (recentlyMoved.current) lastOverId.current = args.active.id
    return lastOverId.current != null ? [{ id: lastOverId.current }] : []
  }, [])

  function dealName(id: UniqueIdentifier): string {
    const found = boardRef.current && typeof id === 'number' ? findCard(boardRef.current, id) : null
    return found ? found.column.cards[found.index].name : 'The deal'
  }

  const announcements: Announcements = {
    onDragStart({ active }) {
      const found = shownRef.current ? findCard(shownRef.current, active.id as number) : null
      if (!found) return undefined
      return `Picked up ${dealName(active.id)}. It's in ${stageName(found.column.stage)}, position ${found.index + 1} of ${found.column.cards.length}.`
    },
    onDragOver({ active, over }) {
      // dnd-kit reports the card over its own place as soon as it's picked
      // up; announcing that would cut off "Picked up ...".
      if (over?.id === lastAnnouncedOver.current) return undefined
      lastAnnouncedOver.current = over?.id ?? null
      const current = shownRef.current
      if (!over || !current) return `${dealName(active.id)} isn't over a column.`
      const stage = stageOf(current, over.id)
      const column = current.columns.find((c) => c.stage === stage)
      if (!stage || !column) return undefined
      const ids = column.cards.map((c) => c.id)
      const total = ids.includes(active.id as number) ? ids.length : ids.length + 1
      const index = typeof over.id === 'number' ? Math.max(0, ids.indexOf(over.id)) : ids.length
      return `${dealName(active.id)} is over ${stageName(stage)}, position ${Math.min(index + 1, total)} of ${total}.`
    },
    onDragEnd() {
      return lastDrop.current ?? undefined
    },
    onDragCancel({ active }) {
      const found = boardRef.current ? findCard(boardRef.current, active.id as number) : null
      return found
        ? `Moving ${dealName(active.id)} was cancelled. It's back in ${stageName(found.column.stage)}.`
        : 'Moving the deal was cancelled.'
    },
  }

  function onDragStart({ active }: DragStartEvent) {
    lastOverId.current = null
    lastDrop.current = null
    lastAnnouncedOver.current = active.id
    setPreview(null)
    setActiveId(active.id as number)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const current = shownRef.current
    if (!over || !current) return
    const from = stageOf(current, active.id)
    const to = stageOf(current, over.id)
    if (!from || !to || from === to) return
    // Into another column: above the card it's over, or below it once the
    // lifted card's top passes that card's middle.
    const ids = current.columns.find((c) => c.stage === to)?.cards.map((c) => c.id) ?? []
    let beforeId: number | null = null
    if (typeof over.id === 'number') {
      const index = ids.indexOf(over.id)
      const lifted = active.rect.current.translated
      const below = lifted != null && lifted.top > over.rect.top + over.rect.height / 2
      beforeId = beforeIdAt(ids, below ? index + 1 : index)
    }
    recentlyMoved.current = true
    setPreview({ stage: to, beforeId })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const current = shownRef.current
    const base = boardRef.current
    const id = active.id as number
    setActiveId(null)
    setPreview(null)
    if (!over || !current || !base) return
    const found = findCard(current, id)
    if (!found) return
    const stage = found.column.stage
    const ids = found.column.cards.map((c) => c.id)
    const from = found.index
    let to = from
    if (typeof over.id === 'number' && ids.includes(over.id)) to = ids.indexOf(over.id)
    const order = arrayMove(ids, from, to)
    lastDrop.current = moveAnnouncement(dealName(id), stage, to, order.length)
    const original = findCard(base, id)
    if (
      original &&
      original.column.stage === stage &&
      sameOrder(
        original.column.cards.map((c) => c.id),
        order,
      )
    )
      return
    move(
      id,
      stage,
      beforeIdAt(
        order.filter((x) => x !== id),
        to,
      ),
    )
  }

  function onDragCancel() {
    setActiveId(null)
    setPreview(null)
  }

  const onMenuMove = useCallback(
    (dealId: number, action: MenuAction) => {
      const current = boardRef.current
      if (!current) return
      const target = menuMove(current, dealId, action)
      if (!target) return
      const after = move(dealId, target.stage, target.beforeId)
      const found = after ? findCard(after, dealId) : null
      if (found) {
        setAnnouncement(
          moveAnnouncement(
            found.column.cards[found.index].name,
            found.column.stage,
            found.index,
            found.column.cards.length,
          ),
        )
      }
      focusAfter.current = dealId
    },
    [move],
  )

  if (!shown) {
    return (
      <>
        <Band title={<PageTitle>Pipeline</PageTitle>} />
        <p className="panel mt-4 text-ink-muted">
          {query.isError ? "Couldn't load the pipeline. Check that the server is running." : 'Loading the pipeline...'}
        </p>
      </>
    )
  }

  const totals = shown.totals
  const activeDeal =
    activeId !== null ? (findCard(shown, activeId)?.column.cards.find((c) => c.id === activeId) ?? null) : null
  const valueOf = (stage: StageKey) => shown.columns.find((c) => c.stage === stage)?.value ?? 0

  return (
    <div className="flex h-[calc(100vh-48px)] min-h-[600px] flex-col" data-page="pipeline">
      <Band
        padding="px-6 py-[18px]"
        title={<PageTitle>Pipeline</PageTitle>}
        actions={
          <>
            <dl className="mr-4 flex gap-8">
              <div>
                <dt className="text-[13px] text-mist">Open pipeline</dt>
                <dd className="num text-xl leading-[1.3] font-semibold" data-testid="total-value">
                  {money(totals.value)}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-mist">Expected revenue</dt>
                <dd className="num text-xl leading-[1.3] font-semibold" data-testid="total-expected">
                  {money(totals.expected)}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-mist">Open deals</dt>
                <dd className="num text-xl leading-[1.3] font-semibold" data-testid="total-count">
                  {count(totals.count)}
                </dd>
              </div>
            </dl>
            <DealForm
              trigger={
                <button type="button" className="btn btn-primary">
                  <Plus size={16} aria-hidden="true" />
                  New deal
                </button>
              }
            />
          </>
        }
      >
        <div className="mt-4">
          <StageBar
            parts={OPEN_STAGES.map((s) => ({ key: s.key, value: valueOf(s.key), color: s.color }))}
            empty="rgba(255, 255, 255, 0.15)"
          />
        </div>
      </Band>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        {/* Each column's card list reaches 4px past the column for the focus
            outline; the padding here keeps the last one from making the
            board scroll sideways. The bottom padding keeps the focus outline
            of a card at the bottom from being cut off, and the negative
            margin puts the columns' bottom edge where the mockup has it.
            "relative" keeps the hidden heading text of columns scrolled out
            of view inside the board: otherwise it widens the whole page when
            the board is narrower than its columns. */}
        <div className="relative -mx-1 mt-4 -mb-1 grid min-h-0 flex-1 auto-cols-[minmax(196px,1fr)] grid-flow-col gap-3 overflow-x-auto px-1 pb-1">
          {shown.columns.map((column) => (
            <PipelineColumn key={column.stage} column={column} onMove={onMenuMove} scrollers={scrollers} />
          ))}
        </div>
        <DragOverlay>{activeDeal ? <OverlayCard deal={activeDeal} /> : null}</DragOverlay>
      </DndContext>
    </div>
  )
}

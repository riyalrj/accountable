// The board: one DndContext, a sortable list per column, a pointer sensor for the mouse and a
// keyboard sensor that moves by column and place (keyboard.ts). Moves save one at a time, and
// the board changes as soon as a card is dropped (movePlan.ts).

import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type {
  Announcements,
  CollisionDetection,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  KeyboardCoordinateGetter,
  UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import { useToast } from '../../components/Toaster'
import { post } from '../../lib/api'
import { keys } from '../../lib/queries'
import type { Card, Meta, Pipeline, StageKey } from '../../lib/types'
import { Column, columnId, isColumnId, stageOfColumnId } from './Column'
import { DragOverlayCard } from './DealCard'
import { ARROW_KEYS, nextSlot } from './keyboard'
import type { ArrowKey, Slot } from './keyboard'
import {
  applyMove,
  beforeIdFor,
  CANCELLED_MESSAGE,
  droppedMessage,
  movedMessage,
  pickedUpMessage,
} from './movePlan'

type Items = Record<StageKey, number[]>

type MoveVariables = { dealId: number; stage: StageKey; beforeId: number | null; previous: Pipeline | undefined }

const INSTRUCTIONS =
  'To move a deal, press Space to pick it up. Use the left and right arrow keys to change its stage and the up and down arrow keys to change its place. Press Space again to drop it, or Escape to put it back. Press Enter to open the deal.'

function itemsOf(board: Pipeline): Items {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Items
}

function stageHolding(items: Items, id: UniqueIdentifier): StageKey | undefined {
  if (isColumnId(id)) return stageOfColumnId(id)
  return (Object.keys(items) as StageKey[]).find((stage) => items[stage].includes(Number(id)))
}

export function useMoveDeal() {
  const client = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationKey: ['move'],
    // Moves save one at a time, in the order they were made.
    scope: { id: 'pipeline' },
    mutationFn: ({ dealId, stage, beforeId }: MoveVariables) =>
      post(`/deals/${dealId}/move`, { stage, before_id: beforeId }),
    onMutate: async () => {
      // The board was already redrawn when the card was dropped (see drop below), so that a move
      // waiting behind another still shows at once. Stop any reload from drawing over it.
      await client.cancelQueries({ queryKey: keys.pipeline })
    },
    onError: (_error, variables) => {
      if (variables.previous) client.setQueryData(keys.pipeline, variables.previous)
      toast("The move wasn't saved. Try again.", 'error')
    },
    onSettled: async () => {
      // The server's answer replaces the instant version, once no other move is waiting.
      if (client.isMutating({ mutationKey: ['move'] }) <= 1) {
        await Promise.all(
          [keys.pipeline, keys.deals, keys.dashboard, keys.timelines].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        )
      }
    },
  })
}

type Props = { board: Pipeline; meta: Meta; onAddDeal: (stage: StageKey) => void }

export function Board({ board, meta, onAddDeal }: Props) {
  const client = useQueryClient()
  const move = useMoveDeal()
  const stages = useMemo(() => meta.stages.map((s) => s.key), [meta])
  const stageNames = useMemo(() => Object.fromEntries(meta.stages.map((s) => [s.key, s.name])), [meta])
  const cardsById = useMemo(() => new Map(board.columns.flatMap((c) => c.deals).map((d) => [d.id, d])), [board])

  // While a card is being moved, the columns' order lives here. Otherwise it comes from the board.
  const [dragItems, setDragItems] = useState<Items | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const items = dragItems ?? itemsOf(board)
  const itemsRef = useRef(items)
  itemsRef.current = items

  const origin = useRef<Slot | null>(null)
  // For keyboard moves: where the card is going, and what dnd-kit should treat it as over.
  const keyboardSlot = useRef<Slot | null>(null)
  const keyboardTarget = useRef<UniqueIdentifier | null>(null)
  const message = useRef<string | undefined>(undefined)

  const slotOf = (all: Items, id: number): Slot => {
    const column = stages.findIndex((stage) => all[stage].includes(id))
    return { column, index: all[stages[column]].indexOf(id) }
  }

  const describe = (slot: Slot, all: Items, id: number) => {
    const stage = stages[slot.column]
    const of = all[stage].filter((other) => other !== id).length + 1
    return { name: stageNames[stage], place: slot.index + 1, of }
  }

  const coordinateGetter: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
    if (!ARROW_KEYS.includes(event.code)) return undefined
    event.preventDefault()
    const active = context.active?.id
    if (active === undefined || keyboardSlot.current === null) return undefined
    const id = Number(active)
    const all = itemsRef.current
    const lengths = stages.map((stage) => all[stage].filter((other) => other !== id).length)
    const slot = nextSlot(lengths, keyboardSlot.current, event.code as ArrowKey)
    keyboardSlot.current = slot

    const stage = stages[slot.column]
    const list = all[stage]
    let target: UniqueIdentifier
    if (list.includes(id)) {
      // Within its own column, dnd-kit's sortable order says "over the card now at that place".
      target = list[Math.min(slot.index, list.length - 1)]
    } else {
      target = list[slot.index] ?? columnId(stage)
    }
    keyboardTarget.current = target
    const where = describe(slot, all, id)
    message.current = movedMessage(where.name, where.place, where.of)

    const rect = context.droppableRects.get(target)
    if (!rect) return currentCoordinates
    if (isColumnId(target)) {
      const last = list[list.length - 1]
      const lastRect = last !== undefined ? context.droppableRects.get(last) : undefined
      return { x: rect.left, y: lastRect ? lastRect.bottom + 8 : rect.top }
    }
    return { x: rect.left, y: rect.top }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const collisionDetection: CollisionDetection = (args) => {
    if (keyboardTarget.current !== null) return [{ id: keyboardTarget.current }]
    const hits = pointerWithin(args)
    let overId = getFirstCollision(hits.length ? hits : rectIntersection(args), 'id')
    if (overId !== null && isColumnId(overId)) {
      const inColumn = itemsRef.current[stageOfColumnId(overId)]
      if (inColumn.length) {
        const nearest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => inColumn.includes(Number(c.id))),
        })
        overId = nearest[0]?.id ?? overId
      }
    }
    return overId === null ? [] : [{ id: overId }]
  }

  function reset() {
    setDragItems(null)
    setActiveId(null)
    origin.current = null
    keyboardSlot.current = null
    keyboardTarget.current = null
  }

  function onDragStart({ active, activatorEvent }: DragStartEvent) {
    const id = Number(active.id)
    const start = itemsOf(board)
    setDragItems(start)
    setActiveId(id)
    origin.current = slotOf(start, id)
    const keyboard = typeof KeyboardEvent !== 'undefined' && activatorEvent instanceof KeyboardEvent
    keyboardSlot.current = keyboard ? origin.current : null
    keyboardTarget.current = keyboard ? id : null
    message.current = pickedUpMessage(cardsById.get(id)?.name ?? 'the deal')
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const id = Number(active.id)
    const from = stageHolding(itemsRef.current, id)
    const to = stageHolding(itemsRef.current, over.id)
    if (!from || !to || from === to) return
    const keyboard = keyboardSlot.current !== null
    setDragItems((current) => {
      const all = current ?? itemsRef.current
      const target = all[to].filter((other) => other !== id)
      let index = target.length
      if (!isColumnId(over.id)) {
        const overIndex = target.indexOf(Number(over.id))
        const translated = active.rect.current.translated
        const below = !keyboard && translated !== null && translated.top > over.rect.top + over.rect.height / 2
        index = overIndex + (below ? 1 : 0)
      }
      return { ...all, [from]: all[from].filter((other) => other !== id), [to]: [...target.slice(0, index), id, ...target.slice(index)] }
    })
    if (keyboard) {
      // The card now sits in its new place, so dnd-kit should treat it as over itself.
      keyboardTarget.current = id
    }
    if (!keyboard) {
      const index = isColumnId(over.id) ? itemsRef.current[to].length : itemsRef.current[to].indexOf(Number(over.id))
      message.current = movedMessage(stageNames[to], index + 1, itemsRef.current[to].length + 1)
    }
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id)
    const start = origin.current
    let all = itemsRef.current
    let slot: Slot

    if (keyboardSlot.current) {
      slot = keyboardSlot.current
    } else {
      if (!over) {
        message.current = CANCELLED_MESSAGE
        reset()
        return
      }
      const stage = stageHolding(all, id)!
      const overStage = stageHolding(all, over.id)
      if (overStage === stage && !isColumnId(over.id)) {
        const list = all[stage]
        all = { ...all, [stage]: arrayMove(list, list.indexOf(id), list.indexOf(Number(over.id))) }
      }
      slot = slotOf(all, id)
    }

    const stage = stages[slot.column]
    const others = all[stage].filter((other) => other !== id)
    const where = describe(slot, all, id)
    message.current = droppedMessage(where.name, where.place, where.of)
    reset()
    if (!start || (start.column === slot.column && start.index === slot.index)) return

    // Draw the board straight away, then save.
    const previous = client.getQueryData<Pipeline>(keys.pipeline)
    void client.cancelQueries({ queryKey: keys.pipeline })
    if (previous) client.setQueryData(keys.pipeline, applyMove(previous, id, stage, slot.index, meta))
    move.mutate({ dealId: id, stage, beforeId: beforeIdFor(others, slot.index), previous })
  }

  function onDragCancel() {
    message.current = CANCELLED_MESSAGE
    reset()
  }

  const announcements: Announcements = {
    onDragStart: () => message.current,
    onDragOver: () => message.current,
    onDragEnd: () => message.current,
    onDragCancel: () => message.current,
  }

  const active = activeId !== null ? cardsById.get(activeId) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
    >
      <div className="relative grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(172px,1fr))] gap-3 overflow-x-auto pb-1">
        {board.columns.map((column) => (
          <Column
            key={column.stage}
            column={column}
            name={stageNames[column.stage] ?? column.stage}
            cards={items[column.stage].map((id) => cardsById.get(id)).filter((c): c is Card => c !== undefined)}
            onAddDeal={onAddDeal}
          />
        ))}
      </div>
      <DragOverlay>{active ? <DragOverlayCard card={active} /> : null}</DragOverlay>
    </DndContext>
  )
}

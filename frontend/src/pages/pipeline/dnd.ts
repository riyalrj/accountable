// Dragging cards between columns with @dnd-kit/core and @dnd-kit/sortable,
// following dnd-kit's multiple-containers example (plan risk 1).

import {
  KeyboardCode,
  closestCorners,
  getFirstCollision,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import type { StageKey } from '../../lib/types'

/** Cards use their deal id; columns use "column:<stage>". */
export function columnId(stage: StageKey): string {
  return `column:${stage}`
}

export function stageOfColumn(id: UniqueIdentifier): StageKey | null {
  return typeof id === 'string' && id.startsWith('column:') ? (id.slice('column:'.length) as StageKey) : null
}

export interface ColumnData {
  type: 'column'
  count: number
}

const ARROWS: string[] = [KeyboardCode.Down, KeyboardCode.Right, KeyboardCode.Up, KeyboardCode.Left]

/** Where the arrow keys take a lifted card: the nearest card in that
 * direction, in its own column for Up and Down and in the next column for
 * Left and Right. An empty column is a target too; a column with cards isn't,
 * so the card lands among them. */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  if (!ARROWS.includes(event.code)) return undefined
  event.preventDefault()
  const { active, collisionRect, droppableRects, droppableContainers, over } = context
  if (!active || !collisionRect) return undefined

  const candidates: DroppableContainer[] = []
  for (const entry of droppableContainers.getEnabled()) {
    const rect = droppableRects.get(entry.id)
    if (!rect) continue
    const data = entry.data.current as ColumnData | { type: 'card' } | undefined
    if (data?.type === 'column' && data.count > 0) continue
    switch (event.code) {
      case KeyboardCode.Down:
        if (collisionRect.top < rect.top) candidates.push(entry)
        break
      case KeyboardCode.Up:
        if (collisionRect.top > rect.top) candidates.push(entry)
        break
      case KeyboardCode.Left:
        if (collisionRect.left >= rect.left + rect.width) candidates.push(entry)
        break
      case KeyboardCode.Right:
        if (collisionRect.left + collisionRect.width <= rect.left) candidates.push(entry)
        break
    }
  }

  const collisions = closestCorners({
    active,
    collisionRect,
    droppableRects,
    droppableContainers: candidates,
    pointerCoordinates: null,
  })
  let closest = getFirstCollision(collisions, 'id')
  if (closest === over?.id && collisions.length > 1) closest = collisions[1].id
  if (closest == null) return undefined

  const target = droppableContainers.get(closest)
  const rect = target?.rect.current
  if (!target?.node.current || !rect) return undefined
  // Into an empty column: below its heading and Add deal button.
  if (stageOfColumn(target.id)) return { x: rect.left + 12, y: rect.top + 112 }
  return { x: rect.left, y: rect.top }
}

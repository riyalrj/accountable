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

type Rect = { top: number; left: number; width: number }

/** Whether a target's rect lies in the arrow key's direction from the card. */
const IN_DIRECTION: Record<string, (card: Rect, target: Rect) => boolean> = {
  [KeyboardCode.Down]: (card, target) => card.top < target.top,
  [KeyboardCode.Up]: (card, target) => card.top > target.top,
  [KeyboardCode.Left]: (card, target) => card.left >= target.left + target.width,
  [KeyboardCode.Right]: (card, target) => card.left + card.width <= target.left,
}

/** Where the arrow keys take a lifted card: the nearest card in that
 * direction, in its own column for Up and Down and in the next column for
 * Left and Right. An empty column is a target too; a column with cards isn't,
 * so the card lands among them. */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const inDirection = IN_DIRECTION[event.code]
  if (!inDirection) return undefined
  event.preventDefault()
  const { active, collisionRect, droppableRects, droppableContainers, over } = context
  if (!active || !collisionRect) return undefined

  const candidates = droppableContainers.getEnabled().filter((entry) => {
    const rect = droppableRects.get(entry.id)
    return rect && isTarget(entry) && inDirection(collisionRect, rect)
  })
  const collisions = closestCorners({
    active,
    collisionRect,
    droppableRects,
    droppableContainers: candidates,
    pointerCoordinates: null,
  })
  let closest = getFirstCollision(collisions, 'id')
  if (closest === over?.id && collisions.length > 1) closest = collisions[1].id
  return closest == null ? undefined : landingPoint(droppableContainers.get(closest))
}

/** Cards and empty columns; a column with cards isn't a target itself. */
function isTarget(entry: DroppableContainer): boolean {
  const data = entry.data.current as ColumnData | { type: 'card' } | undefined
  return !(data?.type === 'column' && data.count > 0)
}

function landingPoint(target: DroppableContainer | undefined) {
  const rect = target?.rect.current
  if (!target?.node.current || !rect) return undefined
  // Into an empty column: below its heading and Add deal button.
  if (stageOfColumn(target.id)) return { x: rect.left + 12, y: rect.top + 112 }
  return { x: rect.left, y: rect.top }
}

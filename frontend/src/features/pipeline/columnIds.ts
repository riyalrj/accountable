import type { StageKey } from '../../lib/types'

// dnd-kit ids for the columns, kept apart from the deal ids, which are numbers.
export const columnId = (stage: StageKey) => `column:${stage}`
export const isColumnId = (id: unknown): id is string => typeof id === 'string' && id.startsWith('column:')
export const stageOfColumnId = (id: string) => id.slice('column:'.length) as StageKey

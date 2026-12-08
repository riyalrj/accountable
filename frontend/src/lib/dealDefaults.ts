// What the deal form fills in when the stage changes (decision 7): the
// stage's probability and, for Won or Lost, today's date. The user can
// change either afterwards, and their changes are kept until the stage
// changes again.

import { stage as stageInfo } from './stages'
import type { StageKey } from './types'

export interface DealFormValues {
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: StageKey
  value: string
  probability: string
  close_date: string
}

export function stageDefaults(
  values: DealFormValues,
  newStage: StageKey,
  today: string,
): Pick<DealFormValues, 'probability' | 'close_date'> {
  const info = stageInfo(newStage)
  return {
    probability: String(info.probability),
    close_date: info.open ? values.close_date : today,
  }
}

/** Apply one field change to the form values. */
export function dealFormChange<K extends keyof DealFormValues>(
  values: DealFormValues,
  field: K,
  value: DealFormValues[K],
  today: string,
): DealFormValues {
  const next = { ...values, [field]: value }
  if (field === 'stage' && value !== values.stage) {
    Object.assign(next, stageDefaults(values, value as StageKey, today))
  }
  return next
}

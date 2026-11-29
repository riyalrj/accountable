// What the deal form fills in when the stage or organization changes. The probabilities,
// today's date and a new deal's defaults all come from /api/meta, which holds the rules.

import type { Deal, Meta, Ref, StageKey } from '../../lib/types'

export type DealFormValues = {
  name: string
  organization: Ref | null
  contact: Ref | null
  stage: StageKey
  value: string
  probability: string
  close_date: string
}

export type DealPreset = { stage?: StageKey; organization?: Ref | null; contact?: Ref | null }

function stageOf(meta: Meta, key: StageKey) {
  const stage = meta.stages.find((s) => s.key === key)
  if (!stage) throw new Error(`Unknown stage ${key}`)
  return stage
}

export function newDealValues(meta: Meta, preset: DealPreset = {}): DealFormValues {
  const stage = stageOf(meta, preset.stage ?? meta.new_deal.stage)
  return {
    name: '',
    organization: preset.organization ?? null,
    contact: preset.organization ? (preset.contact ?? null) : null,
    stage: stage.key,
    value: '',
    probability: String(stage.probability),
    close_date: stage.open ? meta.new_deal.close_date : meta.today,
  }
}

export function dealValues(deal: Deal): DealFormValues {
  return {
    name: deal.name,
    organization: deal.organization,
    contact: deal.contact,
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date,
  }
}

/** Choosing a stage fills in its probability. Choosing Won or Lost fills in today; an open stage leaves the date. */
export function chooseStage(values: DealFormValues, key: StageKey, meta: Meta): DealFormValues {
  const stage = stageOf(meta, key)
  return {
    ...values,
    stage: key,
    probability: String(stage.probability),
    close_date: stage.open ? values.close_date : meta.today,
  }
}

/** Changing the organization clears a main contact chosen at the old one. */
export function chooseOrganization(values: DealFormValues, organization: Ref | null): DealFormValues {
  const same = organization !== null && organization.id === values.organization?.id
  return { ...values, organization, contact: same ? values.contact : null }
}

/** "48,000" or "$48,000" as a number of dollars, or null when it isn't a whole number. */
export function parseMoney(text: string): number | null {
  const cleaned = text.trim().replace(/[$,\s]/g, '')
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null
}

export function toBody(values: DealFormValues) {
  return {
    name: values.name.trim(),
    organization_id: values.organization?.id ?? null,
    contact_id: values.contact?.id ?? null,
    stage: values.stage,
    value: parseMoney(values.value),
    probability: values.probability.trim() === '' ? null : Number(values.probability),
    close_date: values.close_date || null,
  }
}

/**
 * For a PATCH: only the fields that changed, so the API's stage rules know what was set by hand.
 * A probability or close date the form filled in for a new stage matches what the rules would set.
 */
export function changedFields(before: DealFormValues, after: DealFormValues) {
  const was = toBody(before)
  const now = toBody(after)
  return Object.fromEntries(
    (Object.keys(now) as (keyof typeof now)[]).filter((key) => now[key] !== was[key]).map((key) => [key, now[key]]),
  )
}

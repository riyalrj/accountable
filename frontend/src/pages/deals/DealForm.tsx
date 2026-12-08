import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { addDays, format } from 'date-fns'
import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field, describe } from '../../components/dialogs/Field'
import { DialogForm, FormDialog } from '../../components/dialogs/FormDialog'
import { showSaveError } from '../../components/dialogs/saveErrors'
import { ContactPicker } from '../../components/pickers/ContactPicker'
import { OrganizationPicker } from '../../components/pickers/OrganizationPicker'
import type { Picked } from '../../components/pickers/Picker'
import { api } from '../../lib/api'
import { stageDefaults } from '../../lib/dealDefaults'
import { todayIso } from '../../lib/format'
import { keys, useSave } from '../../lib/queries'
import { STAGES, stage as stageInfo } from '../../lib/stages'
import type { DealDetails, StageKey } from '../../lib/types'

const WHOLE = /^\d+$/
const picked = z.object({ id: z.number(), name: z.string() })

/** The organization is required when adding, and when editing a deal that
 * has one (decision 6). It's checked here with the other fields, so every
 * error shows at once. */
function dealSchema(organizationRequired: boolean) {
  return z.object({
    name: z.string().trim().min(1, 'Enter a name.').max(200, 'Use 200 characters or fewer.'),
    organization: picked.nullable().refine((v) => v !== null || !organizationRequired, 'Choose an organization.'),
    contact: picked.nullable(),
    stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
    // Blank means $0, as the placeholder shows.
    value: z
      .string()
      .trim()
      .refine((v) => v === '' || WHOLE.test(v), 'Enter a whole number of dollars.')
      .refine((v) => Number(v) <= 100_000_000, 'Enter a value from $0 to $100,000,000.'),
    probability: z
      .string()
      .trim()
      .regex(WHOLE, 'Enter a whole number.')
      .refine((v) => Number(v) <= 100, 'Enter a probability from 0 to 100.'),
    close_date: z.string().min(1, 'Enter a close date.'),
  })
}
type Values = z.infer<ReturnType<typeof dealSchema>>
const SERVER_FIELDS = ['name', 'organization_id', 'contact_id', 'stage', 'value', 'probability', 'close_date'] as const
const TO_FORM: Record<string, keyof Values> = { organization_id: 'organization', contact_id: 'contact' }

function newDeal(stage: StageKey, organization: Picked | null): Values {
  const today = todayIso()
  const info = stageInfo(stage)
  return {
    name: '',
    organization,
    contact: null,
    stage,
    value: '',
    probability: String(info.probability),
    close_date: info.open ? format(addDays(new Date(), 30), 'yyyy-MM-dd') : today,
  }
}

/** Add or edit a deal. The organization is required when adding and can't be
 * cleared when editing (decision 6). Choosing a stage fills in its
 * probability and, for Won or Lost, today's date (decision 7). */
export function DealForm({
  id,
  stage = 'new',
  organization,
  trigger,
}: {
  id?: number
  /** For "Add deal" in a pipeline column. */
  stage?: StageKey
  /** For "Add deal" on an organization's page. */
  organization?: Picked
  trigger: ReactElement
}) {
  const [open, setOpen] = useState(false)
  return (
    <FormDialog
      title={id === undefined ? 'New deal' : 'Edit deal'}
      trigger={trigger}
      open={open}
      onOpenChange={setOpen}
      wide
    >
      <DealFormBody id={id} stage={stage} organization={organization} onSaved={() => setOpen(false)} />
    </FormDialog>
  )
}

/** The form's fields and saving, mounted only while the dialog is open. */
function DealFormBody({
  id,
  stage,
  organization,
  onSaved,
}: {
  id?: number
  stage: StageKey
  organization?: Picked
  onSaved: () => void
}) {
  const record = useQuery({
    queryKey: keys.record('deals', id ?? 0),
    queryFn: () => api<DealDetails>(`/deals/${id}`),
    enabled: id !== undefined,
  })
  const adding = id === undefined
  const hadOrganization = Boolean(record.data?.organization_id)
  const organizationRequired = adding || hadOrganization
  // useForm reads its options on every render, so the resolver follows this.
  const resolver = useMemo(() => zodResolver(dealSchema(organizationRequired)), [organizationRequired])
  const form = useForm<Values>({ resolver })
  const { register, handleSubmit, reset, setError, control, formState, getValues, setValue } = form
  const errors = formState.errors
  const error = (field: keyof Values) => errors[field]?.message

  useEffect(() => {
    if (adding) reset(newDeal(stage, organization ?? null))
    else if (record.data) {
      const d = record.data
      reset({
        name: d.name,
        organization: d.organization_id ? { id: d.organization_id, name: d.organization_name ?? '' } : null,
        contact: d.contact_id ? { id: d.contact_id, name: d.contact_name ?? '' } : null,
        stage: d.stage,
        value: String(d.value),
        probability: String(d.probability),
        close_date: d.close_date,
      })
    }
  }, [adding, record.data, reset, stage, organization])

  const stageField = register('stage')

  const save = useSave((values: Values) =>
    api<DealDetails>(adding ? '/deals' : `/deals/${id}`, {
      method: adding ? 'POST' : 'PATCH',
      body: {
        name: values.name,
        organization_id: values.organization?.id ?? null,
        contact_id: values.contact?.id ?? null,
        stage: values.stage,
        value: Number(values.value),
        probability: Number(values.probability),
        close_date: values.close_date,
      },
    }),
  )

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Deal saved.')
      onSaved()
    } catch (error) {
      showSaveError(
        error,
        (field, message) => setError(TO_FORM[field] ?? (field as keyof Values), { type: 'server', message }),
        SERVER_FIELDS,
      )
    }
  })

  const organizationId = useWatch({ control, name: 'organization' })?.id ?? null
  const loading = !adding && !record.data
  return (
    <DialogForm onSubmit={submit} submitting={save.isPending || loading}>
      <Field id="deal-name" label="Name" required error={error('name')}>
        <input
          className="field-input"
          aria-required="true"
          autoComplete="off"
          {...describe('deal-name', error('name'))}
          {...register('name')}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-org" label="Organization" required={organizationRequired} error={error('organization')}>
          <Controller
            control={control}
            name="organization"
            render={({ field }) => (
              <OrganizationPicker
                id="deal-org"
                value={field.value ?? null}
                onChange={field.onChange}
                clearable={!adding && !hadOrganization}
                invalid={Boolean(errors.organization)}
                describedBy={errors.organization ? 'deal-org-error' : undefined}
              />
            )}
          />
        </Field>
        <Field id="deal-contact" label="Main contact" error={error('contact')}>
          <Controller
            control={control}
            name="contact"
            render={({ field }) => (
              <ContactPicker
                id="deal-contact"
                value={field.value ?? null}
                onChange={field.onChange}
                organizationId={organizationId}
                invalid={Boolean(errors.contact)}
              />
            )}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-stage" label="Stage" error={error('stage')}>
          <select
            className="field-input"
            {...describe('deal-stage', error('stage'))}
            {...stageField}
            onChange={(event) => {
              const next = event.target.value as StageKey
              const previous = getValues()
              void stageField.onChange(event)
              if (next !== previous.stage) {
                const defaults = stageDefaults(
                  { ...previous, organization_id: null, contact_id: null },
                  next,
                  todayIso(),
                )
                setValue('probability', defaults.probability, { shouldValidate: true })
                setValue('close_date', defaults.close_date, { shouldValidate: true })
              }
            }}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-close" label="Close date" required error={error('close_date')}>
          <input
            className="field-input"
            type="date"
            aria-required="true"
            {...describe('deal-close', error('close_date'))}
            {...register('close_date')}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-value" label="Value (USD)" error={error('value')}>
          <input
            className="field-input num"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            {...describe('deal-value', error('value'))}
            {...register('value')}
          />
        </Field>
        <Field id="deal-probability" label="Probability of close (%)" error={error('probability')}>
          <input
            className="field-input num"
            inputMode="numeric"
            autoComplete="off"
            {...describe('deal-probability', error('probability'))}
            {...register('probability')}
          />
        </Field>
      </div>
    </DialogForm>
  )
}

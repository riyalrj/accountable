import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Combobox } from '../../components/Combobox'
import { applyServerErrors, SelectField, TextField } from '../../components/Fields'
import { FormDialog } from '../../components/FormDialog'
import { useToast } from '../../components/Toaster'
import { get, patch, post } from '../../lib/api'
import { keys, refreshAfterChange, useMeta } from '../../lib/queries'
import { searchContactsAt, searchOrganizations } from '../../lib/search'
import { STAGE_STYLE } from '../../lib/stageStyle'
import type { Deal } from '../../lib/types'
import {
  changedFields,
  chooseOrganization,
  chooseStage,
  dealValues,
  newDealValues,
  parseMoney,
  toBody,
} from './dealFormLogic'
import type { DealFormValues, DealPreset } from './dealFormLogic'

const ref = z.object({ id: z.number(), name: z.string() })
const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  organization: ref.nullable().refine((value) => value !== null, 'Choose an organization'),
  contact: ref.nullable(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  value: z
    .string()
    .trim()
    .min(1, 'Enter a value')
    .refine((value) => parseMoney(value) !== null, 'Enter a whole number of dollars, 0 or more'),
  probability: z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) <= 100, 'Enter a probability from 0 to 100'),
  close_date: z.string().min(1, 'Enter a close date'),
})

const FIELDS = ['name', 'organization', 'contact', 'stage', 'value', 'probability', 'close_date'] as const
const RENAME = { organization_id: 'organization', contact_id: 'contact' }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  dealId?: number | null
  /** For a new deal: the stage, organization or contact it starts with. */
  preset?: DealPreset
  onSaved?: (deal: Deal) => void
}

export function DealForm({ open, onOpenChange, dealId = null, preset, onSaved }: Props) {
  const editing = dealId !== null
  const client = useQueryClient()
  const toast = useToast()
  const meta = useMeta()
  const existing = useQuery({
    queryKey: keys.deal(dealId ?? 0),
    queryFn: () => get<Deal>(`/deals/${dealId}`),
    enabled: open && editing,
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [initial, setInitial] = useState<DealFormValues | null>(null)
  const { register, control, handleSubmit, reset, setError, setValue, getValues, formState } = useForm<DealFormValues>({
    resolver: zodResolver(schema),
  })
  const organization = useWatch({ control, name: 'organization' })

  const loaded = meta.data !== undefined && (!editing || existing.data !== undefined)
  useEffect(() => {
    if (open && loaded && meta.data) {
      const values = editing && existing.data ? dealValues(existing.data) : newDealValues(meta.data, preset)
      setInitial(values)
      reset(values)
      setFormError(null)
    }
    // The preset is read when the form opens.
  }, [open, loaded, existing.data, meta.data, reset])

  const save = useMutation({
    mutationFn: (values: DealFormValues) => {
      if (!editing) return post<Deal>('/deals', toBody(values))
      return patch<Deal>(`/deals/${dealId}`, changedFields(initial ?? values, values))
    },
    onSuccess: async (deal) => {
      toast('Deal saved')
      onOpenChange(false)
      onSaved?.(deal)
      await refreshAfterChange(client)
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, FIELDS, 'deal', RENAME)),
  })

  const onSubmit = handleSubmit(
    (values) => {
      setFormError(null)
      save.mutate(values)
    },
    () => setFormError("Couldn't save the deal. Check the fields marked below."),
  )

  const stages = meta.data?.stages ?? []

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit deal' : 'New deal'}
      onSubmit={onSubmit}
      saving={save.isPending || !loaded}
      formError={formError}
    >
      {loaded && initial && (
        <>
          <TextField label="Name" autoComplete="off" error={formState.errors.name?.message} {...register('name')} />
          <Controller
            control={control}
            name="organization"
            render={({ field, fieldState }) => (
              <Combobox
                label="Organization"
                value={field.value}
                onChange={(next) => {
                  const updated = chooseOrganization(getValues(), next)
                  field.onChange(updated.organization)
                  setValue('contact', updated.contact)
                }}
                search={searchOrganizations}
                queryKey={['organizations']}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="contact"
            render={({ field, fieldState }) => (
              <Combobox
                label="Main contact"
                optional
                value={field.value}
                onChange={field.onChange}
                search={searchContactsAt(organization?.id ?? null)}
                queryKey={['contacts', organization?.id ?? null]}
                disabled={!organization}
                hint={organization ? undefined : 'Choose an organization first'}
                error={fieldState.error?.message}
              />
            )}
          />
          <div className="grid grid-cols-2 gap-4">
            <Controller
              control={control}
              name="stage"
              render={({ field }) => (
                <SelectField
                  label="Stage"
                  value={field.value}
                  onChange={(key) => {
                    const updated = chooseStage(getValues(), key as DealFormValues['stage'], meta.data!)
                    field.onChange(updated.stage)
                    setValue('probability', updated.probability, { shouldValidate: true })
                    setValue('close_date', updated.close_date, { shouldValidate: true })
                  }}
                  options={stages.map((s) => ({ value: s.key, label: s.name, swatch: STAGE_STYLE[s.key].fill }))}
                  error={formState.errors.stage?.message}
                />
              )}
            />
            <TextField
              label="Value in US dollars"
              inputMode="numeric"
              autoComplete="off"
              placeholder="48000"
              error={formState.errors.value?.message}
              {...register('value')}
            />
            <TextField
              label="Probability (%)"
              inputMode="numeric"
              autoComplete="off"
              error={formState.errors.probability?.message}
              {...register('probability')}
            />
            <TextField label="Close date" type="date" error={formState.errors.close_date?.message} {...register('close_date')} />
          </div>
        </>
      )}
    </FormDialog>
  )
}

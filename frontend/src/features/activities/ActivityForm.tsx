import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useEffect, useId, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Checkbox } from '../../components/Checkbox'
import { applyServerErrors, SelectField, TextArea, TextField } from '../../components/Fields'
import { FormDialog } from '../../components/FormDialog'
import { useToast } from '../../components/Toaster'
import { patch, post } from '../../lib/api'
import { refreshAfterChange } from '../../lib/queries'
import type { Activity, ActivityType, TimelineItem } from '../../lib/types'

export const TYPE_NAMES: Record<ActivityType, string> = { note: 'Note', call: 'Call', email: 'Email' }

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter a description'),
  occurred_at: z.string().min(1, 'Enter when it happened'),
  follow_up_date: z.string(),
  done: z.boolean(),
})
type Values = z.infer<typeof schema>
const FIELDS = ['type', 'description', 'occurred_at', 'follow_up_date', 'done'] as const

function valuesOf(activity: TimelineItem | null): Values {
  if (!activity) {
    return { type: 'note', description: '', occurred_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"), follow_up_date: '', done: false }
  }
  return {
    type: activity.type ?? 'note',
    description: activity.description ?? '',
    occurred_at: activity.at.slice(0, 16),
    follow_up_date: activity.follow_up_date ?? '',
    done: Boolean(activity.done),
  }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where a new activity is logged. */
  on: { contact_id: number } | { deal_id: number }
  /** The activity to edit, or null to log a new one. */
  activity?: TimelineItem | null
}

export function ActivityForm({ open, onOpenChange, on, activity = null }: Props) {
  const editing = activity !== null
  const client = useQueryClient()
  const toast = useToast()
  const doneId = useId()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, control, handleSubmit, reset, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: valuesOf(null),
  })
  const followUp = useWatch({ control, name: 'follow_up_date' })

  useEffect(() => {
    if (open) {
      reset(valuesOf(activity))
      setFormError(null)
    }
  }, [open, activity, reset])

  const save = useMutation({
    mutationFn: (values: Values) => {
      const body = {
        type: values.type,
        description: values.description,
        occurred_at: values.occurred_at,
        follow_up_date: values.follow_up_date || null,
        done: values.follow_up_date ? values.done : false,
      }
      if (editing) return patch<Activity>(`/activities/${activity.id}`, body)
      return post<Activity>('/activities', { ...body, ...on })
    },
    onSuccess: async () => {
      toast(editing ? 'Activity saved' : 'Activity logged')
      onOpenChange(false)
      await refreshAfterChange(client)
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, FIELDS, 'activity')),
  })

  const onSubmit = handleSubmit(
    (values) => {
      setFormError(null)
      save.mutate(values)
    },
    () => setFormError("Couldn't save the activity. Check the fields marked below."),
  )

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit activity' : 'Log activity'}
      onSubmit={onSubmit}
      saving={save.isPending}
      formError={formError}
    >
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <SelectField
            label="Type"
            value={field.value}
            onChange={field.onChange}
            options={(Object.keys(TYPE_NAMES) as ActivityType[]).map((t) => ({ value: t, label: TYPE_NAMES[t] }))}
          />
        )}
      />
      <TextArea label="Description" error={formState.errors.description?.message} {...register('description')} />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="When it happened"
          type="datetime-local"
          error={formState.errors.occurred_at?.message}
          {...register('occurred_at')}
        />
        <TextField
          label="Follow-up date"
          type="date"
          optional
          error={formState.errors.follow_up_date?.message}
          {...register('follow_up_date')}
        />
      </div>
      {followUp && (
        <Controller
          control={control}
          name="done"
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <Checkbox id={doneId} checked={field.value} onCheckedChange={field.onChange} label="Done" />
              <label htmlFor={doneId} className="font-medium">
                Done
              </label>
            </div>
          )}
        />
      )}
    </FormDialog>
  )
}

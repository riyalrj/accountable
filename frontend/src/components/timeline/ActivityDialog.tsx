import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type ReactElement } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field, describe } from '../dialogs/Field'
import { DialogForm, FormDialog } from '../dialogs/FormDialog'
import { showSaveError } from '../dialogs/saveErrors'
import { api } from '../../lib/api'
import { fromLocalInput, toLocalInput } from '../../lib/format'
import { useSave } from '../../lib/queries'
import type { TimelineEntry } from '../../lib/types'
import { ACTIVITY_FIELDS, activitySchema } from './LogActivityForm'
import { TYPE_NAMES } from './icons'

const schema = activitySchema.extend({ done: z.boolean() })
type Values = z.infer<typeof schema>

/** Edit an activity from the timeline (R-ACT-2). */
export function ActivityDialog({ entry, trigger }: { entry: TimelineEntry; trigger: ReactElement }) {
  const [open, setOpen] = useState(false)
  return (
    <FormDialog title="Edit activity" trigger={trigger} open={open} onOpenChange={setOpen}>
      <ActivityFormBody entry={entry} onSaved={() => setOpen(false)} />
    </FormDialog>
  )
}

/** The form's fields and saving, mounted only while the dialog is open. */
function ActivityFormBody({ entry, onSaved }: { entry: TimelineEntry; onSaved: () => void }) {
  const form = useForm<Values>({ resolver: zodResolver(schema) })
  const { register, handleSubmit, reset, setError, formState, control } = form
  const errors = formState.errors

  useEffect(() => {
    reset({
      type: entry.type ?? 'note',
      description: entry.description ?? '',
      occurred_at: toLocalInput(entry.at),
      follow_up_date: entry.follow_up_date ?? '',
      done: Boolean(entry.done),
    })
  }, [entry, reset])

  const save = useSave((values: Values) =>
    api(`/activities/${entry.id}`, {
      method: 'PATCH',
      body: {
        type: values.type,
        description: values.description,
        occurred_at: fromLocalInput(values.occurred_at),
        follow_up_date: values.follow_up_date || null,
        done: values.follow_up_date ? values.done : false,
      },
    }),
  )

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Activity saved.')
      onSaved()
    } catch (error) {
      showSaveError(
        error,
        (field, message) => setError(field as keyof Values, { type: 'server', message }),
        ACTIVITY_FIELDS,
      )
    }
  })

  const hasFollowUp = Boolean(useWatch({ control, name: 'follow_up_date' }))
  return (
    <DialogForm onSubmit={submit} submitting={save.isPending}>
      <Field id="activity-type" label="Type" error={errors.type?.message}>
        <select className="field-input" {...describe('activity-type', errors.type?.message)} {...register('type')}>
          {(['call', 'email', 'note'] as const).map((type) => (
            <option key={type} value={type}>
              {TYPE_NAMES[type]}
            </option>
          ))}
        </select>
      </Field>
      <Field id="activity-description" label="Description" required error={errors.description?.message}>
        <textarea
          className="field-input"
          rows={3}
          aria-required="true"
          {...describe('activity-description', errors.description?.message)}
          {...register('description')}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="activity-when" label="When" error={errors.occurred_at?.message}>
          <input
            type="datetime-local"
            className="field-input"
            {...describe('activity-when', errors.occurred_at?.message)}
            {...register('occurred_at')}
          />
        </Field>
        <Field id="activity-follow-up" label="Follow-up date" error={errors.follow_up_date?.message}>
          <input
            type="date"
            className="field-input"
            {...describe('activity-follow-up', errors.follow_up_date?.message)}
            {...register('follow_up_date')}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2.5 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-sea-green-text" disabled={!hasFollowUp} {...register('done')} />
        Follow-up done
        {!hasFollowUp && <span className="font-normal text-ink-muted">(add a follow-up date first)</span>}
      </label>
      {errors.done && <p className="field-error">{errors.done.message}</p>}
    </DialogForm>
  )
}

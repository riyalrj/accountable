import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field, describe } from '../dialogs/Field'
import { showSaveError } from '../dialogs/saveErrors'
import { api } from '../../lib/api'
import { fromLocalInput, toLocalInput } from '../../lib/format'
import { useSave } from '../../lib/queries'
import { TYPE_NAMES } from './icons'

export const activitySchema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'Enter a description.').max(5000, 'Use 5,000 characters or fewer.'),
  occurred_at: z.string().min(1, 'Enter when it happened.'),
  follow_up_date: z.string(),
})
export type ActivityValues = z.infer<typeof activitySchema>
export const ACTIVITY_FIELDS = ['type', 'description', 'occurred_at', 'follow_up_date', 'done'] as const

function fresh(): ActivityValues {
  return { type: 'call', description: '', occurred_at: toLocalInput(new Date()), follow_up_date: '' }
}

/** The "Log activity" form at the top of a timeline (spec 3.7). */
export function LogActivityForm({ target }: { target: { contact_id: number } | { deal_id: number } }) {
  const form = useForm<ActivityValues>({ resolver: zodResolver(activitySchema), defaultValues: fresh() })
  const { register, handleSubmit, reset, setError, formState } = form
  const errors = formState.errors
  const save = useSave((values: ActivityValues) =>
    api('/activities', {
      method: 'POST',
      body: {
        ...target,
        type: values.type,
        description: values.description,
        occurred_at: fromLocalInput(values.occurred_at),
        follow_up_date: values.follow_up_date || null,
      },
    }),
  )

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Activity logged.')
      reset(fresh())
    } catch (error) {
      showSaveError(
        error,
        (field, message) => setError(field as keyof ActivityValues, { type: 'server', message }),
        ACTIVITY_FIELDS,
      )
    }
  })

  return (
    <form noValidate onSubmit={submit} aria-label="Log activity" className="rounded-card bg-page p-4">
      <fieldset>
        <legend className="field-label">Type</legend>
        <div className="segmented bg-panel">
          {(['call', 'email', 'note'] as const).map((type) => (
            <label key={type}>
              <input type="radio" value={type} className="sr-only" {...register('type')} />
              {TYPE_NAMES[type]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3">
        <Field id="log-description" label="Description" required error={errors.description?.message}>
          <textarea
            className="field-input min-h-[72px]"
            rows={2}
            aria-required="true"
            {...describe('log-description', errors.description?.message)}
            {...register('description')}
          />
        </Field>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field id="log-when" label="When" error={errors.occurred_at?.message}>
          <input
            type="datetime-local"
            className="field-input"
            {...describe('log-when', errors.occurred_at?.message)}
            {...register('occurred_at')}
          />
        </Field>
        <Field id="log-follow-up" label="Follow-up date" error={errors.follow_up_date?.message}>
          <input
            type="date"
            className="field-input"
            {...describe('log-follow-up', errors.follow_up_date?.message)}
            {...register('follow_up_date')}
          />
        </Field>
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? 'Saving...' : 'Log activity'}
        </button>
      </div>
    </form>
  )
}

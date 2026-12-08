import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field, describe } from '../../components/dialogs/Field'
import { DialogForm, FormDialog } from '../../components/dialogs/FormDialog'
import { showSaveError } from '../../components/dialogs/saveErrors'
import { api } from '../../lib/api'
import { keys, useIndustries, useSave } from '../../lib/queries'
import type { Organization } from '../../lib/types'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200, 'Use 200 characters or fewer.'),
  website: z.string().trim().max(500, 'Use 500 characters or fewer.'),
  industry: z.string().trim().max(100, 'Use 100 characters or fewer.'),
  notes: z.string().trim().max(5000, 'Use 5,000 characters or fewer.'),
})
type Values = z.infer<typeof schema>
const FIELDS = ['name', 'website', 'industry', 'notes'] as const
const EMPTY: Values = { name: '', website: '', industry: '', notes: '' }

/** Add or edit an organization. With an id it edits that one. */
export function OrganizationForm({ id, trigger }: { id?: number; trigger: ReactElement }) {
  const [open, setOpen] = useState(false)
  return (
    <FormDialog
      title={id === undefined ? 'New organization' : 'Edit organization'}
      trigger={trigger}
      open={open}
      onOpenChange={setOpen}
    >
      <OrganizationFormBody id={id} onSaved={() => setOpen(false)} />
    </FormDialog>
  )
}

/** The form's fields and saving, mounted only while the dialog is open. */
function OrganizationFormBody({ id, onSaved }: { id?: number; onSaved: () => void }) {
  const record = useQuery({
    queryKey: keys.record('organizations', id ?? 0),
    queryFn: () => api<Organization>(`/organizations/${id}`),
    enabled: id !== undefined,
  })
  const industries = useIndustries()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: EMPTY })
  const { register, handleSubmit, reset, setError, formState } = form
  const errors = formState.errors

  useEffect(() => {
    if (id !== undefined && record.data) {
      reset({
        name: record.data.name,
        website: record.data.website ?? '',
        industry: record.data.industry ?? '',
        notes: record.data.notes ?? '',
      })
    }
  }, [id, record.data, reset])

  const save = useSave((values: Values) =>
    api<Organization>(id === undefined ? '/organizations' : `/organizations/${id}`, {
      method: id === undefined ? 'POST' : 'PATCH',
      body: values,
    }),
  )

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Organization saved.')
      onSaved()
    } catch (error) {
      showSaveError(error, (field, message) => setError(field as keyof Values, { type: 'server', message }), FIELDS)
    }
  })

  const loading = id !== undefined && !record.data
  return (
    <DialogForm onSubmit={submit} submitting={save.isPending || loading}>
      <Field id="org-name" label="Name" required error={errors.name?.message}>
        <input
          className="field-input"
          aria-required="true"
          autoComplete="off"
          {...describe('org-name', errors.name?.message)}
          {...register('name')}
        />
      </Field>
      <Field id="org-website" label="Website" error={errors.website?.message}>
        <input
          className="field-input"
          placeholder="www.example.com"
          autoComplete="off"
          {...describe('org-website', errors.website?.message)}
          {...register('website')}
        />
      </Field>
      <Field id="org-industry" label="Industry" error={errors.industry?.message}>
        <input
          className="field-input"
          list="industry-suggestions"
          autoComplete="off"
          {...describe('org-industry', errors.industry?.message)}
          {...register('industry')}
        />
        <datalist id="industry-suggestions">
          {(industries.data ?? []).map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
      </Field>
      <Field id="org-notes" label="Notes" error={errors.notes?.message}>
        <textarea
          className="field-input"
          rows={4}
          {...describe('org-notes', errors.notes?.message)}
          {...register('notes')}
        />
      </Field>
    </DialogForm>
  )
}

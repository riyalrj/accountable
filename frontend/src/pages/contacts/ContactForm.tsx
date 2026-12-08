import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field, describe } from '../../components/dialogs/Field'
import { DialogForm, FormDialog } from '../../components/dialogs/FormDialog'
import { showSaveError } from '../../components/dialogs/saveErrors'
import { OrganizationPicker } from '../../components/pickers/OrganizationPicker'
import type { Picked } from '../../components/pickers/Picker'
import { api } from '../../lib/api'
import { keys, useSave } from '../../lib/queries'
import { STATUSES } from '../../lib/stages'
import type { Contact, StatusKey } from '../../lib/types'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200, 'Use 200 characters or fewer.'),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || EMAIL.test(v), 'Enter an email address like name@example.com.'),
  phone: z.string().trim().max(50, 'Use 50 characters or fewer.'),
  job_title: z.string().trim().max(200, 'Use 200 characters or fewer.'),
  organization: z.object({ id: z.number(), name: z.string() }).nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
})
type Values = z.infer<typeof schema>
const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const

/** Add or edit a contact. The organization is optional (R-CON-1). */
export function ContactForm({
  id,
  organization,
  trigger,
}: {
  id?: number
  /** For "Add contact" on an organization's page. */
  organization?: Picked
  trigger: ReactElement
}) {
  const [open, setOpen] = useState(false)
  return (
    <FormDialog
      title={id === undefined ? 'New contact' : 'Edit contact'}
      trigger={trigger}
      open={open}
      onOpenChange={setOpen}
    >
      <ContactFormBody id={id} organization={organization} onSaved={() => setOpen(false)} />
    </FormDialog>
  )
}

/** The form's fields and saving, mounted only while the dialog is open. */
function ContactFormBody({ id, organization, onSaved }: { id?: number; organization?: Picked; onSaved: () => void }) {
  const record = useQuery({
    queryKey: keys.record('contacts', id ?? 0),
    queryFn: () => api<Contact>(`/contacts/${id}`),
    enabled: id !== undefined,
  })
  const form = useForm<Values>({ resolver: zodResolver(schema) })
  const { register, handleSubmit, reset, setError, control, formState } = form
  const errors = formState.errors

  useEffect(() => {
    if (id === undefined) {
      reset({ name: '', email: '', phone: '', job_title: '', organization: organization ?? null, status: 'lead' })
    } else if (record.data) {
      const c = record.data
      reset({
        name: c.name,
        email: c.email ?? '',
        phone: c.phone ?? '',
        job_title: c.job_title ?? '',
        organization: c.organization_id ? { id: c.organization_id, name: c.organization_name ?? '' } : null,
        status: c.status,
      })
    }
  }, [id, record.data, reset, organization])

  const save = useSave((values: Values) =>
    api<Contact>(id === undefined ? '/contacts' : `/contacts/${id}`, {
      method: id === undefined ? 'POST' : 'PATCH',
      body: {
        name: values.name,
        email: values.email,
        phone: values.phone,
        job_title: values.job_title,
        organization_id: values.organization?.id ?? null,
        status: values.status,
      },
    }),
  )

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Contact saved.')
      onSaved()
    } catch (error) {
      showSaveError(
        error,
        (field, message) =>
          setError((field === 'organization_id' ? 'organization' : field) as keyof Values, { type: 'server', message }),
        FIELDS,
      )
    }
  })

  const loading = id !== undefined && !record.data
  return (
    <DialogForm onSubmit={submit} submitting={save.isPending || loading}>
      <Field id="contact-name" label="Name" required error={errors.name?.message}>
        <input
          className="field-input"
          aria-required="true"
          autoComplete="off"
          {...describe('contact-name', errors.name?.message)}
          {...register('name')}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <input
            className="field-input"
            type="email"
            autoComplete="off"
            {...describe('contact-email', errors.email?.message)}
            {...register('email')}
          />
        </Field>
        <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
          <input
            className="field-input"
            type="tel"
            autoComplete="off"
            {...describe('contact-phone', errors.phone?.message)}
            {...register('phone')}
          />
        </Field>
      </div>
      <Field id="contact-job" label="Job title" error={errors.job_title?.message}>
        <input
          className="field-input"
          autoComplete="off"
          {...describe('contact-job', errors.job_title?.message)}
          {...register('job_title')}
        />
      </Field>
      <Field
        id="contact-org"
        label="Organization"
        error={errors.organization?.message}
        hint="Optional. Some leads work on their own."
      >
        <Controller
          control={control}
          name="organization"
          render={({ field }) => (
            <OrganizationPicker
              id="contact-org"
              value={field.value ?? null}
              onChange={field.onChange}
              clearable
              invalid={Boolean(errors.organization)}
              describedBy={errors.organization ? 'contact-org-error' : 'contact-org-hint'}
            />
          )}
        />
      </Field>
      <Field id="contact-status" label="Status" error={errors.status?.message}>
        <select className="field-input" {...describe('contact-status', errors.status?.message)} {...register('status')}>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key as StatusKey}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
    </DialogForm>
  )
}

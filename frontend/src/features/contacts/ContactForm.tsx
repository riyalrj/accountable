import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Combobox } from '../../components/Combobox'
import { SelectField, TextField } from '../../components/Fields'
import { FormDialog } from '../../components/FormDialog'
import { useToast } from '../../components/useToast'
import { get, patch, post } from '../../lib/api'
import { keys, refreshAfterChange } from '../../lib/queries'
import { searchOrganizations } from '../../lib/search'
import { applyServerErrors } from '../../lib/serverErrors'
import { STATUS_NAMES, STATUS_STYLE } from '../../lib/stageStyle'
import type { Contact, Ref, Status } from '../../lib/types'
import { useMoveWarning } from './moveWarning'

// The same check the API makes, so the message shows before saving.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const ref = z.object({ id: z.number(), name: z.string() })
const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || EMAIL.test(value), 'Enter a valid email address, such as name@example.com'),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  organization: ref.nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
})
type Values = z.infer<typeof schema>
const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const

function valuesOf(contact: Contact | undefined, organization: Ref | null): Values {
  if (!contact) return { name: '', email: '', phone: '', job_title: '', organization, status: 'lead' }
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization: contact.organization,
    status: contact.status,
  }
}

function body(values: Values) {
  return {
    name: values.name,
    email: values.email,
    phone: values.phone,
    job_title: values.job_title,
    organization_id: values.organization?.id ?? null,
    status: values.status,
  }
}

const STATUS_OPTIONS = (Object.keys(STATUS_NAMES) as Status[]).map((s) => ({
  value: s,
  label: STATUS_NAMES[s],
  swatch: STATUS_STYLE[s].fill,
}))

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  contactId?: number | null
  /** For a new contact added from an organization's page. */
  organization?: Ref | null
  onSaved?: (contact: Contact) => void
}

export function ContactForm({ open, onOpenChange, contactId = null, organization = null, onSaved }: Props) {
  const editing = contactId !== null
  const client = useQueryClient()
  const toast = useToast()
  const existing = useQuery({
    queryKey: keys.contact(contactId ?? 0),
    queryFn: () => get<Contact>(`/contacts/${contactId}`),
    enabled: open && editing,
  })
  const { register, control, handleSubmit, reset, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: valuesOf(undefined, organization),
  })
  const chosenOrganization = useWatch({ control, name: 'organization' })
  const warning = useMoveWarning(open, contactId, existing.data, chosenOrganization)

  const loaded = !editing || existing.data !== undefined
  // The preset organization is read when the form opens, and doesn't refill the form if it changes later.
  const fill = useEffectEvent((contact: Contact | undefined) => reset(valuesOf(contact, organization)))
  useEffect(() => {
    if (open && loaded) fill(existing.data)
  }, [open, loaded, existing.data])

  const save = useMutation({
    mutationFn: (values: Values) => {
      if (!editing) return post<Contact>('/contacts', body(values))
      const before = body(valuesOf(existing.data, null))
      const after = body(values)
      const changes = Object.fromEntries(
        (Object.keys(after) as (keyof typeof after)[]).filter((k) => after[k] !== before[k]).map((k) => [k, after[k]]),
      )
      return patch<Contact>(`/contacts/${contactId}`, changes)
    },
    onSuccess: async (contact) => {
      toast('Contact saved')
      onOpenChange(false)
      onSaved?.(contact)
      await refreshAfterChange(client)
    },
    onError: (error) => setError('root', { message: applyServerErrors(error, setError, FIELDS, 'contact') }),
  })

  const onSubmit = handleSubmit(
    (values) => save.mutate(values),
    () => setError('root', { message: "Couldn't save the contact. Check the fields marked below." }),
  )

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit contact' : 'New contact'}
      onSubmit={onSubmit}
      saving={save.isPending || !loaded}
      formError={formState.errors.root?.message}
      notice={
        warning && (
          <p role="alert" className="flex gap-2 rounded-card bg-marigold-tint px-3 py-2.5">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-marigold-ink" />
            <span>{warning}</span>
          </p>
        )
      }
    >
      <TextField label="Name" autoComplete="off" error={formState.errors.name?.message} {...register('name')} />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Email"
          type="email"
          optional
          autoComplete="off"
          error={formState.errors.email?.message}
          {...register('email')}
        />
        <TextField label="Phone" optional autoComplete="off" {...register('phone')} />
      </div>
      <TextField label="Job title" optional autoComplete="off" {...register('job_title')} />
      <Controller
        control={control}
        name="organization"
        render={({ field, fieldState }) => (
          <Combobox
            label="Organization"
            optional
            value={field.value}
            onChange={field.onChange}
            search={searchOrganizations}
            queryKey={['organizations']}
            error={fieldState.error?.message ?? formState.errors.organization?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="status"
        render={({ field }) => (
          <SelectField label="Status" value={field.value} onChange={field.onChange} options={STATUS_OPTIONS} />
        )}
      />
    </FormDialog>
  )
}

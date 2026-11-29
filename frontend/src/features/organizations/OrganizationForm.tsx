import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { applyServerErrors, TextArea, TextField } from '../../components/Fields'
import { FormDialog } from '../../components/FormDialog'
import { SuggestField } from '../../components/SuggestField'
import { useToast } from '../../components/Toaster'
import { get, patch, post } from '../../lib/api'
import { keys, refreshAfterChange, useIndustries } from '../../lib/queries'
import type { Organization } from '../../lib/types'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  website: z.string().trim(),
  industry: z.string().trim(),
  notes: z.string().trim(),
})
type Values = z.infer<typeof schema>
const FIELDS = ['name', 'website', 'industry', 'notes'] as const
const EMPTY: Values = { name: '', website: '', industry: '', notes: '' }

function valuesOf(organization: Organization | undefined): Values {
  if (!organization) return EMPTY
  return {
    name: organization.name,
    website: organization.website ?? '',
    industry: organization.industry ?? '',
    notes: organization.notes ?? '',
  }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Leave out to add a new organization. */
  organizationId?: number | null
  onSaved?: (organization: Organization) => void
}

export function OrganizationForm({ open, onOpenChange, organizationId = null, onSaved }: Props) {
  const editing = organizationId !== null
  const client = useQueryClient()
  const toast = useToast()
  const industries = useIndustries()
  const existing = useQuery({
    queryKey: keys.organization(organizationId ?? 0),
    queryFn: () => get<Organization>(`/organizations/${organizationId}`),
    enabled: open && editing,
  })
  const [formError, setFormError] = useState<string | null>(null)
  const { register, control, handleSubmit, reset, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  })

  const loaded = !editing || existing.data !== undefined
  useEffect(() => {
    if (open && loaded) {
      reset(valuesOf(existing.data))
      setFormError(null)
    }
  }, [open, loaded, existing.data, reset])

  const save = useMutation({
    mutationFn: (values: Values) => {
      if (!editing) return post<Organization>('/organizations', values)
      const before = valuesOf(existing.data)
      const changes = Object.fromEntries(FIELDS.filter((f) => values[f] !== before[f]).map((f) => [f, values[f]]))
      return patch<Organization>(`/organizations/${organizationId}`, changes)
    },
    onSuccess: async (organization) => {
      toast('Organization saved')
      onOpenChange(false)
      onSaved?.(organization)
      await refreshAfterChange(client)
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, FIELDS, 'organization')),
  })

  const onSubmit = handleSubmit(
    (values) => {
      setFormError(null)
      save.mutate(values)
    },
    () => setFormError("Couldn't save the organization. Check the fields marked below."),
  )

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit organization' : 'New organization'}
      onSubmit={onSubmit}
      saving={save.isPending || !loaded}
      formError={formError}
    >
      <TextField label="Name" autoComplete="off" error={formState.errors.name?.message} {...register('name')} />
      <TextField label="Website" optional autoComplete="off" placeholder="example.com" {...register('website')} />
      <Controller
        control={control}
        name="industry"
        render={({ field }) => (
          <SuggestField
            label="Industry"
            optional
            value={field.value}
            onChange={field.onChange}
            suggestions={industries.data ?? []}
          />
        )}
      />
      <TextArea label="Notes" optional {...register('notes')} />
    </FormDialog>
  )
}

import { useState } from 'react'
import { useOptions } from '../../lib/queries'
import { Picker, useDebounced, type Picked } from './Picker'

/** Lists the chosen organization's contacts first, then others (spec 3.7). */
export function ContactPicker({
  id,
  value,
  onChange,
  organizationId,
  invalid,
  describedBy,
}: {
  id: string
  value: Picked | null
  onChange: (value: Picked | null) => void
  organizationId: number | null
  invalid?: boolean
  describedBy?: string
}) {
  const [query, setQuery] = useState('')
  const q = useDebounced(query)
  const options = useOptions('contacts', q, organizationId)
  return (
    <Picker
      id={id}
      value={value}
      onChange={onChange}
      placeholder="No main contact"
      searchLabel="Search contacts"
      noneLabel="No main contact"
      options={(options.data ?? []).map((o) => ({ ...o, detail: o.organization_name ?? 'No organization' }))}
      loading={options.isFetching}
      query={query}
      onQuery={setQuery}
      pending={q !== query || options.isPlaceholderData}
      invalid={invalid}
      describedBy={describedBy}
    />
  )
}

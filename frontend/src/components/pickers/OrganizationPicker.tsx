import { useState } from 'react'
import { useOptions } from '../../lib/queries'
import { Picker, useDebounced, type Picked } from './Picker'

export function OrganizationPicker({
  id,
  value,
  onChange,
  clearable,
  invalid,
  describedBy,
}: {
  id: string
  value: Picked | null
  onChange: (value: Picked | null) => void
  clearable?: boolean
  invalid?: boolean
  describedBy?: string
}) {
  const [query, setQuery] = useState('')
  const q = useDebounced(query)
  const options = useOptions('organizations', q)
  return (
    <Picker
      id={id}
      value={value}
      onChange={onChange}
      placeholder={clearable ? 'No organization' : 'Choose an organization'}
      searchLabel="Search organizations"
      noneLabel={clearable ? 'No organization' : undefined}
      options={options.data ?? []}
      loading={options.isFetching}
      query={query}
      onQuery={setQuery}
      pending={q !== query || options.isPlaceholderData}
      invalid={invalid}
      describedBy={describedBy}
    />
  )
}

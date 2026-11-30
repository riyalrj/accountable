import { Search } from 'lucide-react'
import { useId } from 'react'

type Props = { label: string; value: string; onChange: (value: string) => void; placeholder?: string }

export function SearchBox({ label, value, onChange, placeholder = 'Search' }: Props) {
  const id = useId()
  return (
    <div className="relative w-72 max-w-full">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
      />
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-card border border-input-line bg-panel pr-3 pl-9 placeholder:text-ink-muted"
      />
    </div>
  )
}

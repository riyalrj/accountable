import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/** Search as you type, 150 ms after the last keystroke. */
export function SearchBox({
  value,
  onSearch,
  label,
  placeholder,
}: {
  value: string
  onSearch: (q: string) => void
  label: string
  placeholder: string
}) {
  const [text, setText] = useState(value)
  const sent = useRef(value)
  const timer = useRef<number | undefined>(undefined)

  // Follow the address when it changes from outside (Back, Clear search).
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value
      setText(value)
    }
  }, [value])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function update(next: string) {
    setText(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      sent.current = next
      onSearch(next)
    }, 150)
  }

  return (
    <div className="relative w-full max-w-[360px]">
      <label htmlFor="table-search" className="sr-only">
        {label}
      </label>
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
      />
      <input
        id="table-search"
        type="search"
        className="field-input pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        onChange={(event) => update(event.target.value)}
      />
      {text && (
        <button
          type="button"
          className="icon-btn absolute top-1/2 right-1 size-8 -translate-y-1/2"
          aria-label="Clear the search box"
          onClick={() => {
            window.clearTimeout(timer.current)
            setText('')
            sent.current = ''
            onSearch('')
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

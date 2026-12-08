import { Command } from 'cmdk'
import { ChevronsUpDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'

export interface Picked {
  id: number
  name: string
}

export function useDebounced<T>(value: T, ms = 150): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}

/** Search-as-you-type picking: cmdk in a Radix popover, searching the server. */
export function Picker({
  id,
  value,
  onChange,
  placeholder,
  searchLabel,
  noneLabel,
  options,
  loading,
  query,
  onQuery,
  pending,
  invalid,
  describedBy,
}: {
  id: string
  value: Picked | null
  onChange: (value: Picked | null) => void
  placeholder: string
  searchLabel: string
  /** When set, the list starts with this choice to clear the field. */
  noneLabel?: string
  options: Array<Picked & { detail?: ReactNode }>
  loading: boolean
  query: string
  onQuery: (q: string) => void
  /** The options shown are still the results of an earlier search. */
  pending: boolean
  invalid?: boolean
  describedBy?: string
}) {
  const [open, setOpen] = useState(false)

  // The highlighted option. cmdk keeps its own, but when the server's results
  // replace the list it can keep pointing at an option that's gone, so Enter
  // picks nothing. So when the results change, highlight the first one: the
  // first match when searching, otherwise the "none" choice if there is one.
  const firstValue = options.length > 0 && (query || !noneLabel) ? String(options[0].id) : noneLabel ? '__none' : ''
  const resultsKey = `${query}|${options.map((o) => o.id).join(',')}`
  const [active, setActive] = useState(firstValue)
  const [seenResults, setSeenResults] = useState(resultsKey)
  if (seenResults !== resultsKey) {
    setSeenResults(resultsKey)
    setActive(firstValue)
  }

  function choose(next: Picked | null) {
    onChange(next)
    setOpen(false)
  }

  // Enter pressed before the results for the typed text have arrived waits
  // for them, then picks the first match. Otherwise it would pick from the
  // last results, still on screen. Moving the highlight with the arrow keys
  // first means the person chose from what's shown, so Enter picks that.
  const enterWaiting = useRef(false)
  const movedSinceTyping = useRef(false)
  const pickFirst = useEffectEvent(() => {
    const first = options.find((o) => String(o.id) === firstValue)
    if (first) choose({ id: first.id, name: first.name })
    else if (firstValue === '__none') choose(null)
  })
  // Runs when the results for the typed text arrive.
  useEffect(() => {
    if (!enterWaiting.current || pending) return
    enterWaiting.current = false
    pickFirst()
  }, [pending])

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          onQuery('')
          enterWaiting.current = false
        }
      }}
    >
      <Popover.Trigger asChild>
        {/* A button can't carry aria-invalid, so the error is tied to it with
            aria-describedby, and data-invalid gives it the error border. */}
        <button
          id={id}
          type="button"
          className="field-input flex items-center justify-between gap-2 text-left"
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-haspopup="listbox"
        >
          <span className={`truncate ${value ? '' : 'text-ink-muted'}`}>{value?.name ?? placeholder}</span>
          <ChevronsUpDown size={16} aria-hidden="true" className="flex-none text-ink-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="popover z-50 w-[var(--radix-popover-trigger-width)] min-w-[260px] p-1.5"
        >
          <Command
            shouldFilter={false}
            label={searchLabel}
            loop
            value={active}
            onValueChange={setActive}
            onKeyDown={(event) => {
              if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) movedSinceTyping.current = true
              // cmdk skips its own Enter when this prevents it.
              if (event.key === 'Enter' && pending && !movedSinceTyping.current) {
                event.preventDefault()
                enterWaiting.current = true
              }
            }}
          >
            <Command.Input
              value={query}
              onValueChange={(next) => {
                movedSinceTyping.current = false
                onQuery(next)
              }}
              placeholder={searchLabel}
              className="field-input h-9"
            />
            <Command.List
              className={`mt-1.5 max-h-64 overflow-y-auto transition-opacity ${pending ? 'opacity-70' : ''}`}
              aria-busy={pending || undefined}
            >
              {noneLabel && (
                <Command.Item
                  value="__none"
                  onSelect={() => choose(null)}
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-sm text-ink-muted data-[selected=true]:bg-page data-[selected=true]:text-ink data-[selected=true]:outline-2 data-[selected=true]:-outline-offset-2 data-[selected=true]:outline-cerulean-strong"
                >
                  {noneLabel}
                </Command.Item>
              )}
              {options.map((option) => (
                <Command.Item
                  key={option.id}
                  value={String(option.id)}
                  onSelect={() => choose({ id: option.id, name: option.name })}
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-sm data-[selected=true]:bg-page data-[selected=true]:outline-2 data-[selected=true]:-outline-offset-2 data-[selected=true]:outline-cerulean-strong"
                >
                  <span className="block font-medium">{option.name}</span>
                  {option.detail && <span className="block text-xs text-ink-muted">{option.detail}</span>}
                </Command.Item>
              ))}
              {!loading && options.length === 0 && <p className="px-2.5 py-2 text-sm text-ink-muted">No matches.</p>}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

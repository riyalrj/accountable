// Choose a record by typing to search the API. Downshift's useCombobox, because Radix has no combobox.

import { useQuery } from '@tanstack/react-query'
import { useCombobox } from 'downshift'
import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { Ref } from '../lib/types'
import { Field, INPUT } from './Fields'

type Props = {
  label: string
  value: Ref | null
  onChange: (value: Ref | null) => void
  /** Searches the API. Called with what's typed, or '' for the first few. */
  search: (text: string) => Promise<Ref[]>
  /** Part of the query key, so different lists don't share results: ['contacts', orgId]. */
  queryKey: readonly unknown[]
  disabled?: boolean
  error?: string
  hint?: string
  placeholder?: string
  optional?: boolean
}

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** What the input shows. It follows the value when that changes from outside, such as a cleared main contact. */
function useInputText(value: Ref | null) {
  const [text, setText] = useState(value?.name ?? '')
  const [shown, setShown] = useState(value)
  if (shown?.id !== value?.id || shown?.name !== value?.name) {
    setShown(value)
    setText(value?.name ?? '')
  }
  return [text, setText] as const
}

export function Combobox({
  label,
  value,
  onChange,
  search,
  queryKey,
  disabled = false,
  error,
  hint,
  placeholder = 'Type to search',
  optional = false,
}: Props) {
  const id = useId()
  const [inputValue, setInputValue] = useInputText(value)
  const [typed, setTyped] = useState('')
  const term = useDebounced(typed, 150)

  const [isOpenState, setIsOpenState] = useState(false)
  const source = JSON.stringify(['combobox', ...queryKey])
  const { data: items = [], isFetching } = useQuery({
    queryKey: ['combobox', ...queryKey, term],
    queryFn: () => search(term),
    enabled: isOpenState && !disabled,
    staleTime: 10_000,
    // While a new search of the same list loads, keep showing the last results, so the list
    // doesn't empty and refill. A different list, such as another organization's contacts, starts empty.
    placeholderData: (previous, previousQuery) =>
      previousQuery && JSON.stringify(previousQuery.queryKey.slice(0, -1)) === source ? previous : undefined,
  })

  const combobox = useCombobox<Ref>({
    id,
    items,
    inputId: id,
    selectedItem: value,
    inputValue,
    itemToString: (item) => item?.name ?? '',
    itemToKey: (item) => item?.id,
    onSelectedItemChange: ({ selectedItem }) => onChange(selectedItem ?? null),
    onIsOpenChange: ({ isOpen }) => {
      setIsOpenState(Boolean(isOpen))
      if (!isOpen) setInputValue(value?.name ?? '')
    },
    onInputValueChange: ({ inputValue: next, type }) => {
      setInputValue(next ?? '')
      if (type === useCombobox.stateChangeTypes.InputChange) {
        setTyped(next ?? '')
        if (!next) onChange(null)
      }
    },
  })
  const { getInputProps, getToggleButtonProps } = combobox

  return (
    <Field label={label} error={error} hint={hint} id={id} optional={optional}>
      <div className="relative">
        <input
          {...getInputProps({
            disabled,
            placeholder: disabled ? undefined : placeholder,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': error ? `${id}-error` : undefined,
            onFocus: () => setTyped(''),
          })}
          className={`${INPUT} pr-16`}
        />
        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center">
          {value && !disabled && (
            <button
              type="button"
              aria-label={`Clear ${label.toLowerCase()}`}
              onClick={() => {
                onChange(null)
                setInputValue('')
              }}
              className="grid size-7 place-items-center rounded-md text-ink-muted hover:bg-mist-fill"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
          <button
            type="button"
            {...getToggleButtonProps({ disabled, 'aria-label': `Show ${label.toLowerCase()} list` })}
            tabIndex={-1}
            className="grid size-7 place-items-center rounded-md text-ink-muted hover:bg-mist-fill disabled:opacity-50"
          >
            <ChevronDown aria-hidden="true" className="size-4" />
          </button>
        </div>
        <ComboboxMenu combobox={combobox} items={items} label={label} selectedId={value?.id} searching={isFetching} />
      </div>
    </Field>
  )
}

type MenuProps = {
  combobox: ReturnType<typeof useCombobox<Ref>>
  items: Ref[]
  label: string
  selectedId: number | undefined
  searching: boolean
}

function ComboboxMenu({ combobox, items, label, selectedId, searching }: MenuProps) {
  const { isOpen, highlightedIndex, getMenuProps, getItemProps } = combobox
  return (
    <>
      <ul
        {...getMenuProps({ 'aria-label': label })}
        className={`absolute top-full right-0 left-0 z-[70] mt-1 max-h-60 overflow-y-auto rounded-card bg-panel p-1 shadow-xl ${
          isOpen && items.length > 0 ? '' : 'hidden'
        }`}
      >
        {isOpen &&
          items.map((item, index) => (
            <li
              key={item.id}
              {...getItemProps({ item, index })}
              className={`cursor-pointer rounded-lg px-3 py-2 ${highlightedIndex === index ? 'bg-mist-fill' : ''} ${
                selectedId === item.id ? 'font-semibold' : ''
              }`}
            >
              {item.name}
            </li>
          ))}
      </ul>
      {isOpen && items.length === 0 && (
        <p className="absolute top-full right-0 left-0 z-[70] mt-1 rounded-card bg-panel px-4 py-3 text-ink-muted shadow-xl">
          {searching ? 'Searching' : 'No matches'}
        </p>
      )}
    </>
  )
}

// Free text with suggestions, such as the industries already in use.

import { useCombobox } from 'downshift'
import { useId } from 'react'
import { Field, INPUT } from './Fields'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  suggestions: string[]
  error?: string
  optional?: boolean
}

export function SuggestField({ label, value, onChange, suggestions, error, optional = false }: Props) {
  const id = useId()
  const typed = value.trim().toLowerCase()
  const items = suggestions.filter((s) => s.toLowerCase().includes(typed) && s.toLowerCase() !== typed)
  const { isOpen, highlightedIndex, getInputProps, getMenuProps, getItemProps } = useCombobox<string>({
    id,
    inputId: id,
    items,
    inputValue: value,
    // Downshift puts the text back to the selected item's, so the selection follows the text.
    selectedItem: suggestions.find((s) => s.toLowerCase() === typed) ?? null,
    onInputValueChange: ({ inputValue }) => onChange(inputValue ?? ''),
    onSelectedItemChange: ({ selectedItem }) => {
      if (selectedItem) onChange(selectedItem)
    },
  })
  return (
    <Field label={label} error={error} id={id} optional={optional}>
      <div className="relative">
        <input {...getInputProps({ 'aria-invalid': error ? true : undefined })} className={INPUT} />
        <ul
          {...getMenuProps({ 'aria-label': `${label} suggestions` })}
          className={`absolute top-full right-0 left-0 z-[70] mt-1 max-h-52 overflow-y-auto rounded-card bg-panel p-1 shadow-xl ${
            isOpen && items.length > 0 ? '' : 'hidden'
          }`}
        >
          {isOpen &&
            items.map((item, index) => (
              <li
                key={item}
                {...getItemProps({ item, index })}
                className={`cursor-pointer rounded-lg px-3 py-2 ${highlightedIndex === index ? 'bg-mist-fill' : ''}`}
              >
                {item}
              </li>
            ))}
        </ul>
      </div>
    </Field>
  )
}

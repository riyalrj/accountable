// Form fields: a label, the control, and the message for that field.

import { Select as RadixSelect } from 'radix-ui'
import { Check, ChevronDown } from 'lucide-react'
import { forwardRef, useId } from 'react'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../lib/api'

export const INPUT =
  'h-10 w-full rounded-card border border-input-line bg-panel px-3 text-ink placeholder:text-ink-muted aria-[invalid=true]:border-raspberry-ink disabled:bg-row-alt disabled:text-ink-muted'

type FieldProps = { label: string; error?: string; hint?: ReactNode; id: string; children: ReactNode; optional?: boolean }

export function Field({ label, error, hint, id, children, optional = false }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium">
        {label}
        {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-small text-ink-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-small font-medium text-raspberry-ink">
          {error}
        </p>
      )}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode; optional?: boolean }

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField(
  { label, error, hint, optional, id: givenId, className = '', ...props },
  ref,
) {
  const generated = useId()
  const id = givenId ?? generated
  return (
    <Field label={label} error={error} hint={hint} id={id} optional={optional}>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${INPUT} ${className}`}
        {...props}
      />
    </Field>
  )
})

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; optional?: boolean }

export const TextArea = forwardRef<HTMLTextAreaElement, AreaProps>(function TextArea(
  { label, error, optional, id: givenId, ...props },
  ref,
) {
  const generated = useId()
  const id = givenId ?? generated
  return (
    <Field label={label} error={error} id={id} optional={optional}>
      <textarea
        ref={ref}
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${INPUT} h-auto py-2`}
        {...props}
      />
    </Field>
  )
})

type Option = { value: string; label: string; swatch?: string }

type SelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  options: Option[]
  error?: string
  name?: string
}

/** A Radix select, for stage, status and type. */
export function SelectField({ label, value, onChange, options, error, name }: SelectProps) {
  const id = useId()
  return (
    <Field label={label} error={error} id={id}>
      <RadixSelect.Root value={value} onValueChange={onChange} name={name}>
        <RadixSelect.Trigger
          id={id}
          aria-invalid={error ? true : undefined}
          className={`${INPUT} flex items-center justify-between gap-2 text-left`}
        >
          <RadixSelect.Value />
          <RadixSelect.Icon>
            <ChevronDown aria-hidden="true" className="size-4 text-ink-muted" />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            className="z-[70] min-w-[var(--radix-select-trigger-width)] rounded-card bg-panel p-1 shadow-xl"
          >
            <RadixSelect.Viewport>
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 outline-none data-[highlighted]:bg-mist-fill"
                >
                  {option.swatch && (
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ background: option.swatch }} />
                  )}
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator className="ml-auto">
                    <Check aria-hidden="true" className="size-4" />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </Field>
  )
}

/**
 * Puts the server's 422 messages beside their fields. Returns the message for the whole form.
 * Fields the form doesn't show are reported in that message.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  what: string,
  /** API field names that the form calls something else, such as organization_id for organization. */
  rename: Record<string, string> = {},
): string {
  if (error instanceof ApiError && error.status === 422) {
    const unknown: string[] = []
    for (const [apiField, message] of Object.entries(error.fieldErrors)) {
      const field = rename[apiField] ?? apiField
      if (fields.includes(field)) setError(field as Path<T>, { type: 'server', message })
      else unknown.push(message)
    }
    const extra = unknown.length ? ` ${unknown.join('. ')}.` : ''
    return `Couldn't save the ${what}. Check the fields marked below.${extra}`
  }
  if (error instanceof ApiError && error.status === 404) return `This ${what} no longer exists.`
  return `Couldn't save the ${what}. Check that Accountable is still running and try again.`
}

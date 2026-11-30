import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api'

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

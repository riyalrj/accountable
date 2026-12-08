import { toast } from 'sonner'
import { ApiError } from '../../lib/api'

/** Server errors on their fields; anything else as a toast, keeping the form
 * open (spec 3.7). */
export function showSaveError(
  error: unknown,
  setFieldError: (field: string, message: string) => void,
  fields: readonly string[],
): void {
  if (error instanceof ApiError && error.kind === 'invalid') {
    let shown = false
    for (const [field, message] of Object.entries(error.fields)) {
      if (fields.includes(field)) {
        setFieldError(field, message)
        shown = true
      }
    }
    if (!shown) toast.error(`Couldn't save. ${error.message}`)
    return
  }
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  toast.error(`Couldn't save. ${message}`)
}

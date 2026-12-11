import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { FormEvent, ReactElement, ReactNode } from 'react'

/** A form in a dialog (spec 3.7). Enter saves, Escape cancels, focus is held
 * inside and returns to the button that opened it.
 *
 * The children are only mounted while the dialog is open, so a form's hooks
 * and fields go in a body component passed as children. A table renders an
 * Edit dialog on every row, and building 25 closed forms on each search or
 * sort made the tables too slow (R-PERF-2). */
export function FormDialog({
  title,
  trigger,
  open,
  onOpenChange,
  children,
  wide,
}: {
  title: string
  trigger?: ReactElement
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`panel fixed top-1/2 left-1/2 z-40 max-h-[calc(100vh-48px)] w-[calc(100vw-48px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto ${
            wide ? 'max-w-[640px]' : 'max-w-[520px]'
          }`}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-semibold tracking-[-0.01em]">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn -mt-1 -mr-2" aria-label="Close">
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The form inside a FormDialog, with Cancel and Save. */
export function DialogForm({
  onSubmit,
  submitting,
  submitLabel = 'Save',
  children,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  submitting?: boolean
  submitLabel?: string
  children: ReactNode
}) {
  return (
    <form noValidate onSubmit={onSubmit}>
      <div className="grid gap-4">{children}</div>
      <div className="mt-6 flex justify-end gap-2.5">
        <Dialog.Close asChild>
          <button type="button" className="btn btn-quiet">
            Cancel
          </button>
        </Dialog.Close>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  )
}

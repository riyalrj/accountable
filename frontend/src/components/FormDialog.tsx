// A form in a dialog. Save and Cancel are at the bottom, and Ctrl+Enter (Cmd+Enter on a Mac) saves.

import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { useRef } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { Button } from './Button'
import { useReturnFocus } from './useReturnFocus'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  children: ReactNode
  saving?: boolean
  submitLabel?: string
  /** A message for the whole form, such as "Couldn't save the deal. Check the fields marked below." */
  formError?: string | null
  /** Shown above the buttons, such as the warning when a contact changes organization. */
  notice?: ReactNode
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  onSubmit,
  children,
  saving = false,
  submitLabel = 'Save',
  formError,
  notice,
}: Props) {
  const form = useRef<HTMLFormElement>(null)
  const returnFocus = useReturnFocus(open)

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      form.current?.requestSubmit()
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          onCloseAutoFocus={returnFocus}
          onOpenAutoFocus={(event) => {
            // Start on the first field rather than the Close button.
            const first = form.current?.querySelector<HTMLElement>(
              'input:not([disabled]), textarea, button[role="combobox"]',
            )
            if (first) {
              event.preventDefault()
              first.focus()
            }
          }}
          onEscapeKeyDown={(event) => {
            // Esc in an open combobox closes its list, not the dialog.
            if (document.activeElement?.getAttribute('aria-expanded') === 'true') event.preventDefault()
          }}
          className="fixed top-[8vh] left-1/2 z-50 flex max-h-[84vh] w-[540px] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col rounded-panel bg-panel shadow-xl"
        >
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="grid size-8 place-items-center rounded-lg hover:bg-mist-fill"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </Dialog.Close>
          </div>
          <form ref={form} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-col">
            <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pt-1 pb-4">
              {formError && (
                <p role="alert" className="rounded-card bg-raspberry-tint px-3 py-2 font-medium">
                  {formError}
                </p>
              )}
              {children}
              {notice}
            </div>
            <div className="flex items-center justify-between gap-3 px-6 pt-2 pb-5">
              <p className="text-small text-ink-muted">Ctrl+Enter saves</p>
              <div className="flex gap-2">
                <Dialog.Close asChild>
                  <Button>Cancel</Button>
                </Dialog.Close>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving' : submitLabel}
                </Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

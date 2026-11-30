// Every delete asks first, names the record and says what else goes. Cancel has focus first.

import { AlertDialog } from 'radix-ui'
import { Button } from './Button'
import { useReturnFocus } from './useReturnFocus'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** "Delete organization" */
  title: string
  /** The full message, or null while the counts load. */
  message: string | null
  onConfirm: () => void
  deleting?: boolean
  error?: string | null
}

export function ConfirmDelete({ open, onOpenChange, title, message, onConfirm, deleting = false, error }: Props) {
  const returnFocus = useReturnFocus(open)
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <AlertDialog.Content
          onCloseAutoFocus={returnFocus}
          className="fixed top-[20vh] left-1/2 z-50 w-[460px] max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-panel bg-panel p-6 shadow-xl"
        >
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2">
            {message ?? 'Checking what else this deletes.'}
          </AlertDialog.Description>
          {error && (
            <p role="alert" className="mt-3 rounded-card bg-raspberry-tint px-3 py-2 font-medium">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button>Cancel</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant="danger"
                disabled={deleting || message === null}
                onClick={(event) => {
                  // Stay open until the delete has gone through.
                  event.preventDefault()
                  onConfirm()
                }}
              >
                {deleting ? 'Deleting' : 'Delete'}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

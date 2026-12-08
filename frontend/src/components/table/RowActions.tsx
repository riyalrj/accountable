import { Pencil, Trash2 } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef } from 'react'

/** Always-visible icon buttons, labeled with the record's name (R-A11Y-3). */
export const EditButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<'button'> & { name: string }>(
  function EditButton({ name, ...props }, ref) {
    return (
      <button ref={ref} type="button" className="icon-btn" aria-label={`Edit ${name}`} {...props}>
        <Pencil size={16} aria-hidden="true" />
      </button>
    )
  },
)

export const DeleteButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<'button'> & { name: string }>(
  function DeleteButton({ name, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        className="icon-btn hover:!text-raspberry-strong"
        aria-label={`Delete ${name}`}
        {...props}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    )
  },
)

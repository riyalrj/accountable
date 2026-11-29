import { Pencil, Trash2 } from 'lucide-react'

type Props = { name: string; onEdit: () => void; onDelete: () => void }

/** Edit and Delete on a table row, named for the record so each button says what it acts on. */
export function RowActions({ name, onEdit, onDelete }: Props) {
  return (
    <div className="flex justify-end gap-1">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${name}`}
        title="Edit"
        className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-mist-fill hover:text-ink"
      >
        <Pencil aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${name}`}
        title="Delete"
        className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-raspberry-tint hover:text-raspberry-ink"
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}

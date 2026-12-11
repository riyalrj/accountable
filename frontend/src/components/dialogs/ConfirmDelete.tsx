import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { api } from '../../lib/api'

export type DeleteKind = 'organization' | 'contact' | 'deal' | 'activity'

const PATHS: Record<DeleteKind, string> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
  activity: 'activities',
}

function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
}

const END = "This can't be undone."

/** What happens to the linked records, with their counts (R-DEL-1). */
export function deleteText(kind: DeleteKind, name: string, impact: Record<string, number> | undefined): string {
  if (!impact || kind === 'activity') return END
  if (kind === 'organization') return organizationText(impact)
  if (kind === 'contact') return contactText(name, impact)
  return dealText(impact)
}

function organizationText({ contacts = 0, deals = 0 }: Record<string, number>): string {
  if (!contacts && !deals) return `It has no contacts or deals. ${END}`
  const parts = [contacts && plural(contacts, 'contact', 'contacts'), deals && plural(deals, 'deal', 'deals')].filter(
    Boolean,
  )
  return `Its ${parts.join(' and ')} will be kept, with no organization. ${END}`
}

function contactText(name: string, { activities = 0, deals = 0 }: Record<string, number>): string {
  const sentences = []
  if (activities) {
    sentences.push(
      activities === 1
        ? 'The 1 activity logged on this contact will be deleted.'
        : `The ${plural(activities, 'activity', 'activities')} logged on this contact will be deleted.`,
    )
  }
  if (deals) {
    sentences.push(
      deals === 1
        ? `The 1 deal where ${name} is the main contact will be kept, with no main contact.`
        : `The ${plural(deals, 'deal', 'deals')} where ${name} is the main contact will be kept, with no main contact.`,
    )
  }
  return [...sentences, END].join(' ')
}

function dealText({ activities = 0, stage_changes: changes = 0 }: Record<string, number>): string {
  if (!activities && !changes) return END
  const parts = [
    activities && plural(activities, 'activity', 'activities'),
    changes && plural(changes, 'stage change', 'stage changes'),
  ].filter(Boolean)
  return `Its ${parts.join(' and ')} will be deleted too. ${END}`
}

const TOASTS: Record<DeleteKind, string> = {
  organization: 'Organization deleted.',
  contact: 'Contact deleted.',
  deal: 'Deal deleted.',
  activity: 'Activity deleted.',
}

/** Asks first, names the record, and says what happens to linked records.
 * Cancel has focus when it opens (R-DEL-1). */
export function ConfirmDelete({
  kind,
  id,
  name,
  trigger,
  onDeleted,
}: {
  kind: DeleteKind
  id: number
  name: string
  trigger: ReactElement
  onDeleted?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <AlertDialog.Content className="panel fixed top-1/2 left-1/2 z-40 w-[calc(100vw-48px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2">
          <ConfirmDeleteBody
            kind={kind}
            id={id}
            name={name}
            onDone={() => {
              setOpen(false)
              onDeleted?.()
            }}
          />
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

/** The dialog's text and buttons, mounted only while it's open, so a table
 * row's closed Delete dialog costs nothing (R-PERF-2). */
function ConfirmDeleteBody({
  kind,
  id,
  name,
  onDone,
}: {
  kind: DeleteKind
  id: number
  name: string
  onDone: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const client = useQueryClient()
  const path = PATHS[kind]
  const impact = useQuery({
    queryKey: [path, 'impact', id],
    queryFn: () => api<Record<string, number>>(`/${path}/${id}/delete-impact`),
    enabled: kind !== 'activity',
    gcTime: 0,
    staleTime: 0,
  })

  async function confirm() {
    setDeleting(true)
    try {
      await api(`/${path}/${id}`, { method: 'DELETE' })
    } catch (error) {
      setDeleting(false)
      toast.error(`Couldn't delete. ${error instanceof Error ? error.message : ''}`.trim())
      return
    }
    setDeleting(false)
    toast.success(TOASTS[kind])
    onDone()
    // Refresh everything except the deleted record itself, which would 404.
    client.invalidateQueries({
      predicate: (query) => {
        const [key, part, value] = query.queryKey
        return !(key === path && (part === 'one' || part === 'timeline' || part === 'impact') && value === id)
      },
    })
  }

  const title = kind === 'activity' ? 'Delete this activity?' : `Delete ${name}?`
  const ready = kind === 'activity' || impact.isSuccess

  return (
    <>
      <AlertDialog.Title className="text-xl font-semibold tracking-[-0.01em]">{title}</AlertDialog.Title>
      <AlertDialog.Description className="mt-3 text-[15px]">
        {ready
          ? deleteText(kind, name, impact.data)
          : impact.isError
            ? "Couldn't load what would be deleted."
            : 'Checking linked records...'}
      </AlertDialog.Description>
      <div className="mt-6 flex justify-end gap-2.5">
        <AlertDialog.Cancel asChild>
          <button type="button" className="btn btn-quiet">
            Cancel
          </button>
        </AlertDialog.Cancel>
        <button type="button" className="btn btn-danger" disabled={!ready || deleting} onClick={confirm}>
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </>
  )
}

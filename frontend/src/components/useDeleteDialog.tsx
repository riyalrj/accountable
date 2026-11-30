// The delete flow for a record: fetch what else goes, ask, delete, say so and refresh.

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { del } from '../lib/api'
import { contactDeleteMessage, dealDeleteMessage, organizationDeleteMessage } from '../lib/deleteMessage'
import { keys, refreshAfterChange, useDeletePreview } from '../lib/queries'
import type { ContactDeletePreview, DealDeletePreview, OrganizationDeletePreview, Ref } from '../lib/types'
import { ConfirmDelete } from './ConfirmDelete'
import { useToast } from './useToast'

type Kind = 'organizations' | 'contacts' | 'deals'

const NOUN: Record<Kind, string> = { organizations: 'organization', contacts: 'contact', deals: 'deal' }

function message(kind: Kind, preview: unknown): string {
  if (kind === 'organizations') return organizationDeleteMessage(preview as OrganizationDeletePreview)
  if (kind === 'contacts') return contactDeleteMessage(preview as ContactDeletePreview)
  return dealDeleteMessage(preview as DealDeletePreview)
}

export function useDeleteDialog(kind: Kind, onDeleted?: (record: Ref) => void) {
  const [target, setTarget] = useState<Ref | null>(null)
  const client = useQueryClient()
  const toast = useToast()
  const preview = useDeletePreview(kind, target?.id ?? null)
  const noun = NOUN[kind]

  const remove = useMutation({
    mutationFn: (record: Ref) => del(`/${kind}/${record.id}`),
    onSuccess: async (_data, record) => {
      setTarget(null)
      toast(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`)
      // Leave the record's own page before the lists refresh, so it isn't asked for again.
      onDeleted?.(record)
      const detail = kind === 'organizations' ? keys.organization : kind === 'contacts' ? keys.contact : keys.deal
      client.removeQueries({ queryKey: detail(record.id) })
      await refreshAfterChange(client)
    },
  })

  const dialog = (
    <ConfirmDelete
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) {
          setTarget(null)
          remove.reset()
        }
      }}
      title={`Delete ${noun}`}
      message={preview.data ? message(kind, preview.data) : preview.isError ? `Delete ${target?.name}?` : null}
      onConfirm={() => target && remove.mutate(target)}
      deleting={remove.isPending}
      error={remove.isError ? `Couldn't delete the ${noun}. Try again.` : null}
    />
  )

  const ask = useCallback((record: Ref) => setTarget(record), [])
  return { ask, dialog }
}

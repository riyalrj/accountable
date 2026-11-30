import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useToast } from '../../components/useToast'
import { post } from '../../lib/api'
import { keys } from '../../lib/queries'
import type { Pipeline, StageKey } from '../../lib/types'

type MoveVariables = { dealId: number; stage: StageKey; beforeId: number | null; previous: Pipeline | undefined }

export function useMoveDeal() {
  const client = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationKey: ['move'],
    // Moves save one at a time, in the order they were made.
    scope: { id: 'pipeline' },
    mutationFn: ({ dealId, stage, beforeId }: MoveVariables) =>
      post(`/deals/${dealId}/move`, { stage, before_id: beforeId }),
    onMutate: async () => {
      // The board was already redrawn when the card was dropped (see onDragEnd in Board.tsx), so that a move
      // waiting behind another still shows at once. Stop any reload from drawing over it.
      await client.cancelQueries({ queryKey: keys.pipeline })
    },
    onError: (_error, variables) => {
      if (variables.previous) client.setQueryData(keys.pipeline, variables.previous)
      toast("The move wasn't saved. Try again.", 'error')
    },
    onSettled: async () => {
      // The server's answer replaces the instant version, once no other move is waiting.
      if (client.isMutating({ mutationKey: ['move'] }) <= 1) {
        await Promise.all(
          [keys.pipeline, keys.deals, keys.dashboard, keys.timelines].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        )
      }
    },
  })
}

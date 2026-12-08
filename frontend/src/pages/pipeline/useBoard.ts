import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../../lib/api'
import { applyMove } from '../../lib/pipelineMoves'
import { keys, usePipeline } from '../../lib/queries'
import type { Board, StageKey } from '../../lib/types'

interface Move {
  dealId: number
  stage: StageKey
  beforeId: number | null
  /** The board before this move, to put back if it fails. */
  before: Board
}

/** The board as shown, with moves applied before the server replies
 * (R-PIPE-3). The board is kept in component state rather than read straight
 * from the query cache, because the cache tells React about changes a tick
 * later, which would flash the card back to where it came from. */
export function useBoard() {
  const client = useQueryClient()
  const query = usePipeline()
  const [board, setBoard] = useState<Board | undefined>(query.data)
  const [seen, setSeen] = useState(query.data)
  // The board as last drawn, and the newest one while moves wait to be drawn,
  // so quick moves build on each other.
  const latest = useRef(board)
  useLayoutEffect(() => {
    latest.current = board
  }, [board])
  // How many moves are waiting for the server's reply: a ref for the
  // callbacks, which need the count at once, and state for drawing.
  const pending = useRef(0)
  const [moving, setMoving] = useState(0)
  const failed = useRef(false)

  // Take a new board from the server, unless a move is still waiting for its
  // reply: that reply brings a newer board (plan, phase 6).
  if (query.data !== seen) {
    setSeen(query.data)
    if (moving === 0) setBoard(query.data)
  }

  function settle() {
    pending.current -= 1
    setMoving(pending.current)
    if (pending.current > 0) return
    // The dashboard and tables show the moved deal too. After a failure the
    // board itself is fetched again, as other moves may have been undone.
    const refetchBoard = failed.current
    failed.current = false
    void client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'pipeline' || refetchBoard })
  }

  const mutation = useMutation({
    mutationFn: (m: Move) =>
      api<Board>(`/deals/${m.dealId}/move`, { method: 'POST', body: { stage: m.stage, before_id: m.beforeId } }),
    onSuccess: (server) => {
      if (pending.current === 1) {
        latest.current = server
        setBoard(server)
        client.setQueryData(keys.pipeline, server)
      }
    },
    onError: (_error, m) => {
      failed.current = true
      latest.current = m.before
      setBoard(m.before)
      toast.error("Couldn't move the deal. Try again.")
    },
    onSettled: settle,
  })
  const mutate = mutation.mutate

  /** Moves a card above beforeId (or to the bottom) in a stage, at once, and
   * saves it. Returns the board as now shown. */
  const move = useCallback(
    (dealId: number, stage: StageKey, beforeId: number | null): Board | undefined => {
      const before = latest.current
      if (!before) return undefined
      const after = applyMove(before, dealId, stage, beforeId, before.today)
      latest.current = after
      setBoard(after)
      pending.current += 1
      setMoving(pending.current)
      void client.cancelQueries({ queryKey: keys.pipeline })
      mutate({ dealId, stage, beforeId, before })
      return after
    },
    [client, mutate],
  )

  return { board, move, query }
}

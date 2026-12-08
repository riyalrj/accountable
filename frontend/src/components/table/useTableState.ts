import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { tableQuery } from '../../lib/queries'
import {
  changeTableState,
  readTableState,
  writeTableState,
  type TableChange,
  type TableKind,
} from '../../lib/tableState'

/** The table's search, sort, page and filters, kept in the address (R-TAB-4). */
export function useTableState(kind: TableKind) {
  const [params, setParams] = useSearchParams()
  const client = useQueryClient()
  const state = useMemo(() => readTableState(kind, params), [kind, params])
  const latest = useRef(state)
  latest.current = state

  const change = useCallback(
    (tableChange: TableChange) => {
      const next = changeTableState(latest.current, tableChange)
      latest.current = next.state
      // Start loading the new rows now. Changing the address re-renders the
      // page first, and the table's own query would only ask after that.
      void client.prefetchQuery(tableQuery(kind, next.state))
      setParams(writeTableState(kind, next.state), { replace: next.replace })
    },
    [kind, setParams, client],
  )

  return [state, change] as const
}

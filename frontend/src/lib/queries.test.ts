import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { keys, refreshAfterChange } from './queries'

describe('refreshAfterChange', () => {
  it('asks again when a first fetch was already on its way before the change', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    let calls = 0
    let releaseFirst!: () => void
    const firstHeld = new Promise<void>((resolve) => (releaseFirst = resolve))
    const queryKey = keys.contactList({ q: 'Carolyn' })
    const observer = new QueryObserver(client, {
      queryKey,
      queryFn: async () => {
        calls += 1
        // The first answer was worked out before the delete was saved.
        if (calls === 1) {
          await firstHeld
          return ['Carolyn Hawkins']
        }
        return []
      },
    })
    const unsubscribe = observer.subscribe(() => {})
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(client.getQueryState(queryKey)?.fetchStatus).toBe('fetching')

    const refreshed = refreshAfterChange(client)
    releaseFirst()
    await refreshed

    expect(calls).toBe(2)
    expect(client.getQueryData(queryKey)).toEqual([])
    unsubscribe()
  })
})

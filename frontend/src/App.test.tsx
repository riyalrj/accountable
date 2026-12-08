import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from './test/fakeApi'
import { currentLocation, renderApp } from './test/render'

describe('the app around the pages', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('says when an address has no page, and moves between sections', async () => {
    fakeApi({ 'GET /organizations': { items: [], total: 0 } })
    const { user } = renderApp('/nowhere')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')

    await user.click(
      within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('link', { name: 'Organizations' }),
    )
    await waitFor(() => expect(currentLocation()).toBe('/organizations'))
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument()
  })

  it('says when the server is away, and checks again until it is back', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    renderApp('/nowhere')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Can't reach the Accountable server. Check that it's running.",
    )

    const api = fakeApi({})
    await act(() => vi.advanceTimersByTimeAsync(3000))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(api.sent('GET', '/health')).toHaveLength(1)
  })
})

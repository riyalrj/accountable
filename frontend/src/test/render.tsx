import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { App } from '../App'
import { server } from '../lib/api'

let location = ''

function LocationSpy() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    location = pathname + search
  }, [pathname, search])
  return null
}

/** The address the app is showing, path and search. */
export function currentLocation(): string {
  return location
}

/** The whole app at an address, as in the browser, with a fresh cache. */
export function renderApp(path = '/') {
  return renderWithProviders(<App />, path)
}

/** Some part of the app, with the cache, router and toasts it needs. */
export function renderWithProviders(ui: ReactNode, path = '/') {
  server.setReachable(true)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  const user = userEvent.setup()
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        {ui}
        <LocationSpy />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
  return { ...result, user, client }
}

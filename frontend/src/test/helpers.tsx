import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { App } from '../App'
import { ToastProvider } from '../components/Toaster'
import type { Meta } from '../lib/types'

export const META: Meta = {
  today: '2026-11-29',
  stages: [
    { key: 'new', name: 'New', probability: 10, open: true },
    { key: 'qualified', name: 'Qualified', probability: 25, open: true },
    { key: 'proposal', name: 'Proposal', probability: 50, open: true },
    { key: 'negotiation', name: 'Negotiation', probability: 75, open: true },
    { key: 'won', name: 'Won', probability: 100, open: false },
    { key: 'lost', name: 'Lost', probability: 0, open: false },
  ],
  new_deal: { stage: 'new', probability: 10, close_date: '2026-12-29' },
}

type Handler = (url: URL, init: RequestInit | undefined) => unknown

export type ApiCall = { method: string; path: string; params: URLSearchParams; body: unknown }

/**
 * Replaces fetch with a fake API. Each handler is keyed "GET /api/deals" and returns the JSON body.
 * Returns the list of calls made, for checking what was asked for.
 */
export function mockApi(handlers: Record<string, Handler | unknown>) {
  const calls: ApiCall[] = []
  const all: Record<string, Handler | unknown> = { 'GET /api/meta': META, ...handlers }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost')
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, path: url.pathname, params: url.searchParams, body })
      const handler = all[`${method} ${url.pathname}`]
      if (handler === undefined) return new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 })
      const result = typeof handler === 'function' ? (handler as Handler)(url, init) : handler
      if (result instanceof Response) return result
      return new Response(JSON.stringify(result), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
  return calls
}

export function page<T>(items: T[], total = items.length) {
  return { items, total, page: 1, page_size: 25 }
}

/** The whole app at an address, as the browser shows it. */
export function renderApp(route: string) {
  return renderWithProviders(<App />, { route })
}

export function renderWithProviders(ui: ReactNode, { route = '/' }: { route?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

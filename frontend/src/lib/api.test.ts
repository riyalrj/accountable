import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, server, withParams } from './api'

function reply(status: number, body?: unknown) {
  return Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    return error as ApiError
  }
  throw new Error('expected the request to fail')
}

describe('api', () => {
  beforeEach(() => server.setReachable(true))
  afterEach(() => vi.unstubAllGlobals())

  it('returns the JSON of a good reply', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(200, { items: [], total: 0 })),
    )
    await expect(api('/organizations')).resolves.toEqual({ items: [], total: 0 })
  })

  it('sends JSON bodies to /api', async () => {
    const fetch = vi.fn(() => reply(201, { id: 1 }))
    vi.stubGlobal('fetch', fetch)
    await api('/organizations', { method: 'POST', body: { name: 'Acme' } })
    expect(fetch).toHaveBeenCalledWith(
      '/api/organizations',
      expect.objectContaining({
        method: 'POST',
        body: '{"name":"Acme"}',
      }),
    )
  })

  it('turns a 422 into field errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(422, { errors: { name: 'Enter a name.' } })),
    )
    const error = await failure(api('/organizations', { method: 'POST', body: {} }))
    expect(error).toBeInstanceOf(ApiError)
    expect(error.kind).toBe('invalid')
    expect(error.fields).toEqual({ name: 'Enter a name.' })
    expect(error.message).toBe('Enter a name.')
  })

  it('turns a 404 into "not found"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(404, { detail: "This deal doesn't exist." })),
    )
    const error = await failure(api('/deals/9'))
    expect(error.kind).toBe('not-found')
    expect(error.message).toBe('not found')
  })

  it('marks the server unreachable when the network fails, and reachable again after', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    const error = await failure(api('/health'))
    expect(error.kind).toBe('unreachable')
    expect(server.isReachable()).toBe(false)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(200, { status: 'ok' })),
    )
    await api('/health')
    expect(server.isReachable()).toBe(true)
  })

  it("treats the proxy's 502 as unreachable", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(502)),
    )
    const error = await failure(api('/health'))
    expect(error.kind).toBe('unreachable')
    expect(server.isReachable()).toBe(false)
  })

  it('handles 204 and other errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(204)),
    )
    await expect(api('/deals/1', { method: 'DELETE' })).resolves.toBeUndefined()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(500, {})),
    )
    const error = await failure(api('/deals/1'))
    expect(error.kind).toBe('server')
    expect(error.status).toBe(500)
  })

  it('builds query strings without empty values', () => {
    expect(withParams('/deals', { q: 'a b', page: 2, late: false, stage: null, size: undefined })).toBe(
      '/deals?q=a+b&page=2',
    )
  })
})

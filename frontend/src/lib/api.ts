// A small fetch wrapper for the JSON API (spec 3.5).
// - 422 becomes field errors, shown next to the fields in forms.
// - 404 becomes "not found".
// - A network failure marks the server unreachable, for the banner.

export type ApiErrorKind = 'invalid' | 'not-found' | 'server' | 'unreachable'

export class ApiError extends Error {
  kind: ApiErrorKind
  status: number
  fields: Record<string, string>

  constructor(kind: ApiErrorKind, message: string, status = 0, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.fields = fields
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'not-found'
}

// Whether the server answered the last request, for ServerBanner.
let reachable = true
const listeners = new Set<() => void>()

export const server = {
  isReachable: () => reachable,
  setReachable(value: boolean) {
    if (value !== reachable) {
      reachable = value
      listeners.forEach((listener) => listener())
    }
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  params?: Record<string, string | number | boolean | null | undefined>
  signal?: AbortSignal
}

export function withParams(path: string, params?: RequestOptions['params']): string {
  if (!params) return path
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== false) {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `${path}?${query}` : path
}

const UNREACHABLE = "Can't reach the Accountable server. Check that it's running."

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, params, signal } = options
  let response: Response
  try {
    response = await fetch(`/api${withParams(path, params)}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    server.setReachable(false)
    throw new ApiError('unreachable', UNREACHABLE)
  }

  // The dev server's proxy answers 502/504 when the API isn't running.
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    server.setReachable(false)
    throw new ApiError('unreachable', UNREACHABLE, response.status)
  }
  server.setReachable(true)
  return response
}

function failure(status: number, data: { errors?: Record<string, string>; detail?: unknown } | null): ApiError {
  if (status === 422) {
    const fields: Record<string, string> = data?.errors ?? {}
    const message = Object.values(fields)[0] ?? 'Check the highlighted fields.'
    return new ApiError('invalid', message, 422, fields)
  }
  if (status === 404) return new ApiError('not-found', 'not found', 404)
  const detail = typeof data?.detail === 'string' ? data.detail : `The server had a problem (${status}).`
  return new ApiError('server', detail, status)
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options)
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (response.ok) return data as T
  throw failure(response.status, data)
}

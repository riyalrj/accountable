// A fetch wrapper with JSON in and out.

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export type Query = Record<string, string | number | boolean | null | undefined>

export function withQuery(path: string, query?: Query): string {
  if (!query) return path
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '' && value !== false) params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `${path}?${text}` : path
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 404) throw new ApiError(404, 'This record no longer exists.')
    if (response.status === 422) {
      throw new ApiError(
        422,
        'Check the fields marked below.',
        (data as { errors?: Record<string, string> })?.errors ?? {},
      )
    }
    throw new ApiError(response.status, 'Something went wrong on the server. Try again.')
  }
  return data as T
}

export const get = <T>(path: string, query?: Query) => request<T>('GET', withQuery(path, query))
export const post = <T>(path: string, body: unknown) => request<T>('POST', path, body)
export const patch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body)
export const del = (path: string) => request<void>('DELETE', path)

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

// A stand-in for the server: fetch answers from a table of routes, and every
// request is kept so a test can check what was sent.
import { vi } from 'vitest'

export interface Request {
  method: string
  path: string
  params: URLSearchParams
  body: unknown
}

/** A reply with a status other than 200. */
export class Reply {
  status: number
  body: unknown
  constructor(status: number, body?: unknown) {
    this.status = status
    this.body = body
  }
}

type Answer = unknown | ((request: Request, match: Record<string, string>) => unknown)

/** Routes are "METHOD /path", with :name for a part of the path. */
export type Routes = Record<string, Answer>

function matchRoute(pattern: string, method: string, path: string): Record<string, string> | null {
  const [routeMethod, routePath] = pattern.split(' ')
  if (routeMethod !== method) return null
  const want = routePath.split('/')
  const got = path.split('/')
  if (want.length !== got.length) return null
  const match: Record<string, string> = {}
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) match[want[i].slice(1)] = got[i]
    else if (want[i] !== got[i]) return null
  }
  return match
}

function respond(answer: unknown): Response {
  const reply = answer instanceof Reply ? answer : new Reply(answer === undefined ? 204 : 200, answer)
  if (reply.status === 204) return new Response(null, { status: 204 })
  return new Response(JSON.stringify(reply.body ?? null), {
    status: reply.status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Replaces fetch for one test. Unknown routes answer 404. */
export function fakeApi(routes: Routes) {
  const requests: Request[] = []
  const all: Routes = { 'GET /health': { status: 'ok' }, ...routes }
  const fetch = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost')
    const request: Request = {
      method: init.method ?? 'GET',
      path: url.pathname.replace(/^\/api/, ''),
      params: url.searchParams,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    requests.push(request)
    for (const [pattern, answer] of Object.entries(all)) {
      const match = matchRoute(pattern, request.method, request.path)
      if (!match) continue
      const value = typeof answer === 'function' ? await answer(request, match) : answer
      return respond(value)
    }
    return respond(new Reply(404, { detail: 'not found' }))
  })
  vi.stubGlobal('fetch', fetch)
  return {
    requests,
    /** The requests to a method and path, oldest first. */
    sent(method: string, path: string) {
      return requests.filter((r) => r.method === method && r.path === path)
    },
  }
}

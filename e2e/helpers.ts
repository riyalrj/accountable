import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { APIRequestContext, Page } from '@playwright/test'
import { expect } from './fixtures'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

let counter = 0
/** A name no other test uses, like "Acme 9k2x1". */
export function unique(prefix: string): string {
  counter += 1
  return `${prefix} ${Date.now().toString(36).slice(-5)}${counter}`
}

async function post<T>(request: APIRequestContext, path: string, data: object): Promise<T> {
  const response = await request.post(`/api${path}`, { data })
  expect(response.status(), `POST ${path}: ${await response.text()}`).toBe(201)
  return (await response.json()) as T
}

export interface Made {
  id: number
  name: string
}

export function makeOrganization(request: APIRequestContext, data: Record<string, unknown> = {}) {
  return post<Made>(request, '/organizations', { name: unique('Org'), ...data })
}

export function makeContact(request: APIRequestContext, data: Record<string, unknown> = {}) {
  return post<Made & { status: string }>(request, '/contacts', { name: unique('Contact'), ...data })
}

export async function makeDeal(request: APIRequestContext, data: Record<string, unknown> = {}) {
  const organization_id = data.organization_id ?? (await makeOrganization(request)).id
  return post<Made & { stage: string; probability: number }>(request, '/deals', {
    name: unique('Deal'),
    value: 10_000,
    ...data,
    organization_id,
  })
}

export function makeActivity(request: APIRequestContext, data: Record<string, unknown>) {
  return post<{ id: number }>(request, '/activities', { type: 'call', description: unique('Called'), ...data })
}

export async function getJson<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`/api${path}`)
  expect(response.ok(), `GET ${path}`).toBe(true)
  return (await response.json()) as T
}

/** Runs `npm run seed` against a test database (R-RUN-5). */
export function runSeed(db: string): string {
  const result = spawnSync('npm run seed', {
    cwd: ROOT,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, ACCOUNTABLE_DB: db },
  })
  if (result.status !== 0) throw new Error(`npm run seed failed:\n${result.stdout}\n${result.stderr}`)
  return result.stdout
}

/** The page's main heading. */
export function heading(page: Page, name: string | RegExp) {
  return page.getByRole('heading', { level: 1, name })
}

/** Today as YYYY-MM-DD in the browser's (and this computer's) time zone. */
export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Opens every page in this mode: stores it before the page loads, as the
 * toggle would have (R-MODE-2). */
export async function startIn(page: Page, mode: 'light' | 'dark') {
  await page.addInitScript((m) => {
    localStorage.setItem('accountable-theme', m)
  }, mode)
}

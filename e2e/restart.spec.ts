import type { APIRequestContext } from '@playwright/test'
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { expect, test } from './fixtures'
import { ROOT, unique } from './helpers'
import { RESTART } from './ports'

// SC2, R-RUN-3, R-RUN-4: data outlives a restart, and a database that already
// has data isn't seeded again. This test runs its own API on its own database.

const BASE = `http://127.0.0.1:${RESTART.api}/api`

function startApi(): ChildProcess {
  return spawn('uv', ['run', 'python', '-m', 'backend'], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: RESTART.db, ACCOUNTABLE_API_PORT: String(RESTART.api) },
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  })
}

/** Stops the API and the Python process under uv. */
function stopApi(child: ChildProcess) {
  if (child.exitCode !== null || !child.pid) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
  else process.kill(-child.pid, 'SIGTERM')
}

async function waitFor(request: APIRequestContext, up: boolean) {
  await expect
    .poll(
      async () => {
        try {
          return (await request.get(`${BASE}/health`, { timeout: 2_000 })).ok()
        } catch {
          return false
        }
      },
      { timeout: 60_000, intervals: [250] },
    )
    .toBe(up)
}

async function organizationCount(request: APIRequestContext): Promise<number> {
  const response = await request.get(`${BASE}/organizations?size=25`)
  expect(response.ok()).toBe(true)
  return ((await response.json()) as { total: number }).total
}

test('an organization added before a restart is still there after it', async ({ request }) => {
  test.setTimeout(150_000)
  for (const suffix of ['', '-wal', '-shm']) rmSync(RESTART.db + suffix, { force: true })

  let api = startApi()
  try {
    await waitFor(request, true)
    const seeded = await organizationCount(request)
    expect(seeded).toBeGreaterThan(0)

    const name = unique('Survives restart')
    const created = await request.post(`${BASE}/organizations`, { data: { name } })
    expect(created.status()).toBe(201)

    stopApi(api)
    await waitFor(request, false)
    api = startApi()
    await waitFor(request, true)

    const found = await request.get(`${BASE}/organizations?q=${encodeURIComponent(name)}`)
    const body = (await found.json()) as { items: Array<{ name: string }> }
    expect(body.items.map((o) => o.name)).toEqual([name])
    // One more than the sample data: it wasn't seeded a second time.
    expect(await organizationCount(request)).toBe(seeded + 1)
  } finally {
    stopApi(api)
  }
})

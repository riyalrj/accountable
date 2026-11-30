import { spawn, spawnSync } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { rmSync } from 'node:fs'
import { expect, reseed, test } from './fixtures'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

const RESTART_PORT = 8101
const RESTART_DB = 'tmp/restart.db'
const RESTART_URL = `http://127.0.0.1:${RESTART_PORT}`

function startBackend(): ChildProcess {
  return spawn(`uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${RESTART_PORT}`, {
    shell: true,
    detached: process.platform !== 'win32',
    stdio: 'ignore',
    env: { ...process.env, ACCOUNTABLE_DB: RESTART_DB },
  })
}

async function stopBackend(child: ChildProcess) {
  if (child.pid === undefined) return
  if (process.platform === 'win32') spawnSync(`taskkill /pid ${child.pid} /T /F`, { shell: true, stdio: 'ignore' })
  else process.kill(-child.pid, 'SIGTERM')
  await expect
    .poll(
      async () =>
        fetch(`${RESTART_URL}/api/meta`).then(
          () => 'up',
          () => 'down',
        ),
      { timeout: 15_000 },
    )
    .toBe('down')
}

async function waitUntilUp() {
  await expect
    .poll(
      async () =>
        fetch(`${RESTART_URL}/api/meta`).then(
          (r) => r.status,
          () => 0,
        ),
      { timeout: 60_000, intervals: [250] },
    )
    .toBe(200)
}

test('a change made in the app is still there after a refresh', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  const dialog = page.getByRole('dialog', { name: 'New organization' })
  await dialog.getByLabel('Name').fill('Refresh Proof Ltd')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Refresh Proof')
  await expect(page.getByRole('link', { name: 'Refresh Proof Ltd' })).toBeVisible()
})

test('a missing database is created with the sample data, and a change survives a restart', async () => {
  test.setTimeout(120_000)
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${RESTART_DB}${suffix}`, { force: true })

  let backend = startBackend()
  try {
    await waitUntilUp()
    const fresh = await (await fetch(`${RESTART_URL}/api/organizations`)).json()
    expect(fresh.total).toBe(15)

    const created = await fetch(`${RESTART_URL}/api/organizations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Survives Restart Co' }),
    })
    expect(created.status).toBe(201)
  } finally {
    await stopBackend(backend)
  }

  backend = startBackend()
  try {
    await waitUntilUp()
    const found = await (await fetch(`${RESTART_URL}/api/organizations?q=Survives`)).json()
    expect(found.items.map((o: { name: string }) => o.name)).toEqual(['Survives Restart Co'])
    const all = await (await fetch(`${RESTART_URL}/api/organizations`)).json()
    expect(all.total).toBe(16)
  } finally {
    await stopBackend(backend)
  }
})

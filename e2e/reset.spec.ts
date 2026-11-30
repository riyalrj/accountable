import { spawnSync } from 'node:child_process'
import { E2E_DB, expect, reseed, test } from './fixtures'
import type { APIRequestContext } from '@playwright/test'

// Runs the real command while the test servers are running.
test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

function seed(args: string, answer?: string) {
  const result = spawnSync(`npm run seed --silent${args}`, {
    shell: true,
    input: answer === undefined ? '' : `${answer}\n`,
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    encoding: 'utf8',
  })
  expect(result.status, result.stderr).toBe(0)
  return result.stdout
}

async function addOrganization(api: APIRequestContext, name: string) {
  expect((await api.post('/api/organizations', { data: { name } })).status()).toBe(201)
}

async function exists(api: APIRequestContext, name: string) {
  const body = await (await api.get('/api/organizations', { params: { q: name } })).json()
  return body.items.some((o: { name: string }) => o.name === name)
}

test('npm run seed answered with no changes nothing', async ({ api }) => {
  await addOrganization(api, 'Keep Me Ltd')
  const output = seed('', 'no')
  expect(output).toContain('This replaces all your data with the sample data. Type yes to continue:')
  expect(output).toContain('Cancelled. Nothing was changed.')
  expect(await exists(api, 'Keep Me Ltd')).toBe(true)
})

test('answered with yes, it brings back the sample data, and a refresh shows it', async ({ page, api }) => {
  await api.delete(
    `/api/organizations/${(await (await api.get('/api/organizations', { params: { q: 'Halden Foods' } })).json()).items[0].id}`,
  )
  await page.goto('/organizations')
  await expect(page.getByRole('link', { name: 'Keep Me Ltd' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Halden Foods' })).toBeHidden()

  const output = seed('', 'yes')
  expect(output).toContain('The sample data is back')

  await page.reload()
  await expect(page.getByRole('link', { name: 'Halden Foods' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Keep Me Ltd' })).toBeHidden()
  expect(await exists(api, 'Keep Me Ltd')).toBe(false)
})

test('--yes resets without asking', async ({ api }) => {
  await addOrganization(api, 'Gone Soon Ltd')
  const output = seed(' -- --yes')
  expect(output).not.toContain('Type yes to continue')
  expect(await exists(api, 'Gone Soon Ltd')).toBe(false)
})

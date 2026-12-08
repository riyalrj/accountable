// Starts a server for the Playwright tests (plan, scripts/).
//   node scripts/test-server.mjs api [--large]   fresh database, then the API
//   node scripts/test-server.mjs web             Vite, pointed at the test API
// Ports and the database path come from ACCOUNTABLE_API_PORT,
// ACCOUNTABLE_WEB_PORT and ACCOUNTABLE_DB, set by playwright.config.ts.
import { spawn, spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './ensure-deps.mjs'

const [mode, ...flags] = process.argv.slice(2)

function start(command, cwd) {
  const child = spawn(command, { cwd, shell: true, stdio: 'inherit', env: process.env })
  child.on('exit', (code) => process.exit(code ?? 1))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
}

if (mode === 'api') {
  const db = process.env.ACCOUNTABLE_DB
  if (!db) {
    console.error('Set ACCOUNTABLE_DB to the test database path.')
    process.exit(1)
  }
  // A fresh database each run: the API seeds it on startup.
  for (const suffix of ['', '-wal', '-shm']) rmSync(db + suffix, { force: true })
  if (flags.includes('--large')) {
    const seeded = spawnSync('uv run python -m backend.seed --large', {
      cwd: ROOT,
      shell: true,
      stdio: 'inherit',
      env: process.env,
    })
    if (seeded.status !== 0) process.exit(seeded.status ?? 1)
  }
  start('uv run python -m backend', ROOT)
} else if (mode === 'web') {
  // Vite refuses a second dev server for the same project. The tests run
  // their own on other ports, alongside each other and alongside the user's
  // running app, so they skip that check.
  start('npm run dev -- --bypass-lock', join(ROOT, 'frontend'))
} else {
  console.error('Usage: node scripts/test-server.mjs api [--large] | web')
  process.exit(1)
}

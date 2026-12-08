// Checks Node and uv, and installs dependencies when they're missing or out
// of date. Runs before `npm run dev` (plan, scripts/).
import { spawnSync } from 'node:child_process'
import { existsSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function fail(message) {
  console.error(message)
  process.exit(1)
}

function run(command) {
  // shell: true so Windows finds npm.cmd and uv; cwd instead of paths in the
  // command, because the repo path can have spaces (plan risk 6).
  const result = spawnSync(command, { cwd: ROOT, shell: true, stdio: 'inherit' })
  if (result.status !== 0) fail(`"${command}" failed. Fix the error above and try again.`)
}

function olderThan(target, source) {
  if (!existsSync(target)) return true
  if (!existsSync(source)) return false
  return statSync(target).mtimeMs < statSync(source).mtimeMs
}

export function ensureDeps() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) {
    fail(
      `Accountable needs Node 24 or later. This is Node ${process.versions.node}. Install it from https://nodejs.org and try again.`,
    )
  }
  const uv = spawnSync('uv --version', { shell: true, stdio: 'ignore' })
  if (uv.status !== 0) {
    fail('Accountable needs uv to run its server. Install it from https://docs.astral.sh/uv/ and try again.')
  }
  if (olderThan(join(ROOT, 'node_modules', '.package-lock.json'), join(ROOT, 'package-lock.json'))) {
    console.log('Installing the web dependencies...')
    run('npm install')
  }
  // uv sync leaves .venv alone when nothing changed, so a marker records the
  // last sync.
  const synced = join(ROOT, '.venv', '.accountable-synced')
  if (olderThan(synced, join(ROOT, 'uv.lock'))) {
    console.log('Installing the server dependencies...')
    run('uv sync')
    writeFileSync(synced, '')
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) ensureDeps()

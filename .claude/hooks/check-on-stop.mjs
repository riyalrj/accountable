// Claude Code hook (Stop): when Claude finishes a turn, runs npm run check:quick. If that fails, Claude
// carries on with the end of the output, to fix what failed. It blocks once: when Claude finishes again
// after that, stop_hook_active is true and the hook lets it stop, so it can't loop.
// When the files are the same as at the last run that passed, it doesn't run the checks again.

import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const LOG = join(ROOT, 'tmp', 'check-quick.log')
const PASSED = join(ROOT, 'tmp', 'check-quick-passed')
const TAIL_LINES = 100

function git(args, env = process.env) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', env })
  return result.status === 0 ? result.stdout.trim() : null
}

/** A hash of every file git would commit, staged or not, or null if git can't make one. */
function filesHash() {
  const index = git(['rev-parse', '--git-path', 'index'])
  if (!index) return null
  // git add -A into a copy of the index, so the real one stays as it is.
  const copy = join(tmpdir(), `accountable-stop-hook-${process.pid}.index`)
  try {
    if (existsSync(resolve(ROOT, index))) copyFileSync(resolve(ROOT, index), copy)
    const env = { ...process.env, GIT_INDEX_FILE: copy }
    return git(['add', '--all'], env) === null ? null : git(['write-tree'], env)
  } finally {
    rmSync(copy, { force: true })
  }
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
  if (input.stop_hook_active) return

  const hash = filesHash()
  if (hash && existsSync(PASSED) && readFileSync(PASSED, 'utf8').trim() === hash) return

  const run = spawnSync('npm run check:quick 2>&1', {
    cwd: ROOT,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  })
  const output = stripVTControlCharacters(`${run.stdout ?? ''}${run.error ? `\n${run.error.message}` : ''}`)
  mkdirSync(dirname(LOG), { recursive: true })
  writeFileSync(LOG, output)

  if (run.status === 0) {
    if (hash) writeFileSync(PASSED, `${hash}\n`)
    return
  }
  rmSync(PASSED, { force: true })
  const tail = output.trimEnd().split(/\r?\n/).slice(-TAIL_LINES).join('\n')
  console.log(
    JSON.stringify({
      decision: 'block',
      reason:
        'npm run check:quick failed when you finished. Fix what it found, then run npm run check:quick to ' +
        "confirm it passes, because this hook won't stop you a second time. The whole output is in " +
        `tmp/check-quick.log. Its last ${TAIL_LINES} lines:\n\n${tail}`,
    }),
  )
}

main()

// Claude Code Stop hook: when Claude finishes a turn, runs npm run check:quick
// and sends any failure back to Claude to fix. It blocks once. When Claude is
// already going again because of this hook (stop_hook_active), it lets Claude
// stop without checking again, so it can never loop.
//
// It also lets Claude stop while a check or test run is still going in the
// background: the turn isn't over, as Claude wakes when that run ends, and two
// runs at once would write the same coverage files. It checks at the end of
// that later turn.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
// The most output sent back for each failed check: its start and its end.
const KEEP = 2500
const TEST_RUN = /\bnpm\s+(test|run\s+(check|test))|\b(pytest|vitest|playwright)\b/

/** Whether a check or test run is among the background tasks still going. */
export function testsRunning(backgroundTasks = []) {
  return backgroundTasks.some((task) => TEST_RUN.test(task.command ?? ''))
}

function shorten(text) {
  if (text.length <= 2 * KEEP) return text
  const cut = text.length - 2 * KEEP
  return `${text.slice(0, KEEP)}\n[... ${cut} characters cut ...]\n${text.slice(-KEEP)}`
}

/** check.mjs prints "=== name ===" before each check's output. */
function sections(output) {
  const parts = output.split(/^=== (.+) ===$/m)
  const byName = new Map()
  for (let i = 1; i < parts.length; i += 2) byName.set(parts[i], parts[i + 1].replace(/^\n+/, '').trimEnd())
  return byName
}

/** The message for Claude: which checks failed, and what they printed. */
export function failureReport(output) {
  const clean = stripVTControlCharacters(output).replace(/\r\n/g, '\n')
  const byName = sections(clean)
  const summary = byName.get('npm run check:quick')
  const failed = [...(summary ?? '').matchAll(/^\s*FAIL\s+(.+?)\s{2,}\S+$/gm)].map((m) => m[1])
  const details = failed.length
    ? failed.map((name) => `=== ${name} ===\n${shorten(byName.get(name) ?? '')}`).join('\n\n')
    : shorten(clean.trim())
  return [
    `npm run check:quick failed${failed.length ? `: ${failed.join(', ')}` : ''}.`,
    'Fix what it found, without weakening any rule, and run npm run check:quick to confirm.',
    'This hook only blocks once, so it will let you stop next time without checking again.',
    '',
    details,
    ...(summary ? ['', summary] : []),
  ].join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
  if (input.stop_hook_active || testsRunning(input.background_tasks)) process.exit(0)

  // A shell so Windows finds npm, with the command's two outputs in one stream.
  const run = spawnSync('npm run check:quick 2>&1', {
    cwd: ROOT,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (run.status === 0) process.exit(0)

  const output = run.error ? `npm run check:quick could not run: ${run.error.message}` : run.stdout
  console.log(JSON.stringify({ decision: 'block', reason: failureReport(output) }))
}

// npm run check: formatting, linting, complexity, types, secrets, then every
// test npm test runs, with unit test coverage of at least 80%. Every check
// runs even after one fails, and the run fails if any of them failed.
//
// npm run check:quick runs the same checks without the end-to-end tests.
// npm run format fixes what the two formatting checks find.
import { spawnSync } from 'node:child_process'
import { ROOT } from './ensure-deps.mjs'

const quick = process.argv.includes('--quick')

const CHECKS = [
  { name: 'Prettier', command: 'npx --no-install prettier --check .' },
  // ESLint also holds every function to a complexity of 15, and fails on warnings.
  { name: 'ESLint', command: 'npx --no-install eslint --max-warnings=0 .' },
  { name: 'Ruff format', command: 'uv run ruff format --check' },
  // Ruff also holds every function to a complexity of 15 (C901).
  { name: 'Ruff check', command: 'uv run ruff check' },
  { name: 'Frontend types (tsc)', command: 'npm run --silent typecheck -w frontend' },
  { name: 'Backend types (ty)', command: 'uv run ty check' },
  { name: 'Secrets (gitleaks)', command: 'node scripts/secrets.mjs' },
  { name: 'API tests and coverage', command: 'npm run --silent test:api' },
  { name: 'Frontend unit tests and coverage', command: 'npm run --silent test:web' },
  { name: 'End-to-end tests', command: 'npm run --silent test:e2e', slow: true },
]

function seconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`
}

const results = []
for (const check of CHECKS.filter((c) => !(quick && c.slow))) {
  console.log(`\n=== ${check.name} ===\n`)
  const started = performance.now()
  // A shell, so Windows finds npx, npm and uv; the commands use no paths, as
  // the repo's own path can have spaces in it.
  const { status } = spawnSync(check.command, { cwd: ROOT, shell: true, stdio: 'inherit' })
  results.push({ name: check.name, passed: status === 0, ms: performance.now() - started })
}

const width = Math.max(...results.map((r) => r.name.length))
console.log(`\n=== npm run ${quick ? 'check:quick' : 'check'} ===\n`)
for (const r of results) {
  console.log(`  ${r.passed ? 'pass' : 'FAIL'}  ${r.name.padEnd(width)}  ${seconds(r.ms)}`)
}
const failed = results.filter((r) => !r.passed)
const total = seconds(results.reduce((sum, r) => sum + r.ms, 0))
if (failed.length > 0) {
  console.log(
    `\n${failed.length} of ${results.length} checks failed, in ${total}: ${failed.map((r) => r.name).join(', ')}.`,
  )
  process.exit(1)
}
console.log(`\nAll ${results.length} checks passed, in ${total}.`)

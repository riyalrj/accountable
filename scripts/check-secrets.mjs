// npm run check:secrets: looks for secrets with gitleaks, in every commit on every branch and in
// the files on disk. With --staged, as the pre-commit hook runs it, it looks at the staged changes
// instead. .gitleaks.toml lets .env through, where your own keys go, on the grounds that git ignores
// it, so this also fails if git doesn't ignore .env, or has it staged, or has ever stored it.

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// Secrets never appear in the output, even when one is found.
const GITLEAKS_OPTIONS = ['--config', '.gitleaks.toml', '--redact', '--no-banner']

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function git(...args) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return { ok: result.status === 0, output: result.stdout.trim() }
}

function checkGitleaksIsInstalled() {
  const result = spawnSync('gitleaks', ['version'], { stdio: 'ignore' })
  if (result.status !== 0) {
    fail(
      'gitleaks is not installed. Install it with "winget install -e --id Gitleaks.Gitleaks" on Windows or ' +
        '"brew install gitleaks" on a Mac, or from https://github.com/gitleaks/gitleaks/releases, then open a new terminal.',
    )
  }
}

function checkEnvStaysOutOfGit() {
  // --no-index reads .gitignore alone. Without it, a staged .env counts as not ignored, and the next check
  // gives the right advice for that.
  if (existsSync(join(ROOT, '.env')) && !git('check-ignore', '--quiet', '--no-index', '.env').ok) {
    fail('git does not ignore .env, so the keys in it could be committed. Put .env back in .gitignore.')
  }
  if (git('ls-files', '--error-unmatch', '.env').ok) {
    fail('.env is staged or committed. Run "git rm --cached .env" so git stops tracking it.')
  }
  const commits = git('log', '--all', '--format=%h', '--', '.env').output
  if (commits) {
    fail(
      `.env is in these commits: ${commits.split('\n').join(', ')}. Remove it from the history and change the keys in it.`,
    )
  }
}

function scan(what, args) {
  console.log(`gitleaks: ${what}`)
  const result = spawnSync('gitleaks', [...args, ...GITLEAKS_OPTIONS], { cwd: ROOT, stdio: 'inherit' })
  if (result.status !== 0) fail(`gitleaks found a secret in ${what}. Remove it, and change it if it was ever pushed.`)
}

checkGitleaksIsInstalled()
checkEnvStaysOutOfGit()
if (process.argv.includes('--staged')) {
  scan('the staged changes', ['git', '--pre-commit', '--staged'])
} else {
  scan('every commit on every branch', ['git', '--log-opts=--all'])
  scan('the files on disk', ['dir', '.'])
}

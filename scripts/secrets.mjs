// The secrets check in npm run check: gitleaks over every commit on every
// branch, then over the files on disk, committed or not. With --staged, as the
// pre-commit hook runs it, gitleaks reads only the staged changes.
//
// .gitleaks.toml lets .env hold keys, because git ignores it. So this first
// makes sure that's still true: .env is ignored, not staged and in no commit.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ROOT } from './ensure-deps.mjs'

function git(...args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
}

/** Why .env can't be allowed any more, or null when it's still ignored. */
export function envProblem({ ignored, tracked, committed }) {
  if (tracked) return '.env is staged or committed. Run "git rm --cached .env" and keep it out of git.'
  if (committed) return '.env is in a commit, so its keys are in the git history. Change those keys.'
  if (!ignored) return '.env is no longer ignored by git. Put ".env" back in .gitignore.'
  return null
}

function checkEnv() {
  const problem = envProblem({
    ignored: git('check-ignore', '-q', '.env').status === 0,
    tracked: git('ls-files', '.env').stdout.trim() !== '',
    committed: git('log', '--all', '--format=%h', '--', '.env').stdout.trim() !== '',
  })
  if (problem) console.error(problem)
  return problem === null
}

// --verbose says where each leak is, and --redact hides the secret itself.
const GITLEAKS_FLAGS = ['--config', '.gitleaks.toml', '--redact', '--verbose', '--no-banner']

function gitleaks(...args) {
  const result = spawnSync('gitleaks', [...args, ...GITLEAKS_FLAGS], { cwd: ROOT, stdio: 'inherit' })
  if (result.error?.code === 'ENOENT') {
    console.error(
      'The secrets check needs gitleaks. Install it with "winget install -e --id Gitleaks.Gitleaks" on Windows or "brew install gitleaks" on a Mac, then try again.',
    )
    process.exit(1)
  }
  return result.status === 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // --staged, for the pre-commit hook: only what's about to be committed.
  const scans = process.argv.includes('--staged')
    ? [() => gitleaks('git', '--pre-commit', '--staged')]
    : [() => gitleaks('git'), () => gitleaks('dir', '.')]
  const results = [checkEnv(), ...scans.map((scan) => scan())]
  process.exit(results.every(Boolean) ? 0 : 1)
}

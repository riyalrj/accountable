// `npm run dev`: starts the API and the web server together, and prints the
// address once both answer (plan, scripts/).
import { ROOT, ensureDeps } from './ensure-deps.mjs'
import { join } from 'node:path'

ensureDeps()

const apiPort = process.env.ACCOUNTABLE_API_PORT || '8000'
const webPort = process.env.ACCOUNTABLE_WEB_PORT || '5173'
const env = { ACCOUNTABLE_API_PORT: apiPort, ACCOUNTABLE_WEB_PORT: webPort }

// Imported after ensureDeps, which may have just installed it.
const { concurrently } = await import('concurrently')

const { result } = concurrently(
  [
    { name: 'api', command: 'uv run python -m backend', cwd: ROOT, env },
    { name: 'web', command: 'npm run dev', cwd: join(ROOT, 'frontend'), env },
  ],
  { killOthersOn: ['failure', 'success'], prefixColors: ['cyan', 'magenta'] },
)

async function answers(url) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}

async function waitForHealth() {
  // The API first, then once through the web port to prove the proxy works.
  // Asking through the proxy before the API is up makes Vite log errors.
  for (let i = 0; i < 240; i++) {
    if (stopped) return false
    if (await answers(`http://127.0.0.1:${apiPort}/api/health`)) {
      for (let j = 0; j < 40; j++) {
        if (await answers(`http://127.0.0.1:${webPort}/api/health`)) return true
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      return false
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return false
}

let stopped = false
result.then(
  () => process.exit(0),
  () => {
    stopped = true
    process.exit(1)
  },
)

if (await waitForHealth()) {
  if (!stopped) {
    console.log(`\nAccountable is running at http://localhost:${webPort}\nPress Ctrl+C to stop it.\n`)
  }
} else if (!stopped) {
  console.error('\nThe servers took too long to start. Check the messages above.\n')
}

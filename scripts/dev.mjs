// npm run dev: installs what's missing, then runs the backend and frontend together.
// Uses only Node's own modules, because nothing else is installed when it first runs.
//
// The frontend is a production build, served by vite preview: a page loads as a few files and
// React runs its production build, so a full refresh shows its data well within a second.
// npm run dev -- --hot uses Vite's dev server instead, which shows frontend changes as they're
// saved. That's for changing the code: a full refresh is slower there, about 1 to 2.5 seconds
// with a few thousand records.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const IS_WINDOWS = process.platform === 'win32'
const HOST = '127.0.0.1'
const API_PORT = 8000
const WEB_PORT = 5173
const HOT = process.argv.slice(2).includes('--hot')

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function run(command, label) {
  const result = spawnSync(command, { cwd: ROOT, stdio: 'inherit', shell: true })
  if (result.status !== 0) fail(`${label} failed. Read the messages above, fix the problem and run npm run dev again.`)
}

function checkTools() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) {
    fail(
      `Accountable needs Node.js 24 or later, and this is Node.js ${process.versions.node}. Install the current LTS from https://nodejs.org and try again.`,
    )
  }
  const uv = spawnSync('uv --version', { shell: true, stdio: 'ignore' })
  if (uv.status !== 0) {
    fail(
      'Accountable needs uv to run its Python backend. Install it from https://docs.astral.sh/uv/getting-started/installation/ and try again.',
    )
  }
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, HOST)
  })
}

async function checkPorts() {
  const taken = []
  for (const [port, what] of [
    [API_PORT, 'the backend'],
    [WEB_PORT, 'the frontend'],
  ]) {
    if (!(await portIsFree(port))) taken.push(`port ${port} (${what})`)
  }
  if (taken.length) {
    const list = taken.join(' and ')
    fail(
      `${list[0].toUpperCase()}${list.slice(1)} ${taken.length > 1 ? 'are' : 'is'} already in use. Is Accountable already running in another window? Stop it, or close whatever is using the port, and try again.`,
    )
  }
}

const children = []
let stopping = false

function start(label, command) {
  const child = spawn(command, {
    cwd: ROOT,
    shell: true,
    // A process group of its own on Mac and Linux, so stopping it stops everything it started.
    detached: !IS_WINDOWS,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  const prefix = `${label} | `
  for (const stream of [child.stdout, child.stderr]) {
    let buffered = ''
    stream.on('data', (chunk) => {
      buffered += chunk.toString()
      const lines = buffered.split(/\r?\n/)
      buffered = lines.pop() ?? ''
      for (const line of lines) process.stdout.write(prefix + line + '\n')
    })
    stream.on('end', () => {
      if (buffered) process.stdout.write(prefix + buffered + '\n')
    })
  }
  child.on('exit', (code) => {
    if (!stopping) {
      console.log(`\n${label} stopped (exit code ${code ?? 'none'}), so Accountable is stopping too.`)
      stopAll(code || 1)
    }
  })
  children.push(child)
  return child
}

function killTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return
  try {
    if (IS_WINDOWS) {
      spawnSync(`taskkill /pid ${child.pid} /T /F`, { shell: true, stdio: 'ignore' })
    } else {
      process.kill(-child.pid, 'SIGTERM')
    }
  } catch {
    // Already gone.
  }
}

function stopAll(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) killTree(child)
  process.exit(code)
}

async function waitFor(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (stopping) return false
    try {
      const response = await fetch(url)
      if (response.ok) return true
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return false
}

async function main() {
  checkTools()

  if (!existsSync(join(ROOT, 'node_modules', '.package-lock.json'))) {
    console.log('Installing the npm packages. This only happens on the first run.')
    run('npm install', 'Installing the npm packages')
  }
  console.log('Checking the Python packages.')
  run('uv sync', 'Installing the Python packages')

  await checkPorts()

  if (!HOT) {
    console.log('Building the frontend.')
    run('npm --workspace frontend exec -- vite build --logLevel error', 'Building the frontend')
  }

  process.on('SIGINT', () => stopAll(0))
  process.on('SIGTERM', () => stopAll(0))
  process.on('SIGHUP', () => stopAll(0))

  start(
    'api',
    `uv run uvicorn accountable.main:app --host ${HOST} --port ${API_PORT} --reload --reload-dir backend/accountable`,
  )
  start('web', HOT ? 'npm --workspace frontend run dev' : 'npm --workspace frontend run preview')

  const [apiUp, webUp] = await Promise.all([
    waitFor(`http://${HOST}:${API_PORT}/api/meta`, 120_000),
    waitFor(`http://${HOST}:${WEB_PORT}/`, 120_000),
  ])
  if (stopping) return
  if (!apiUp || !webUp) {
    console.log(`\n${apiUp ? 'The frontend' : 'The backend'} didn't start within 2 minutes. Read the messages above.`)
    stopAll(1)
    return
  }
  console.log(`\nAccountable is running. Open http://localhost:${WEB_PORT} in Google Chrome. Press Ctrl+C to stop.\n`)
  if (HOT) console.log('Frontend changes show as you save them.\n')
  else
    console.log(
      'Frontend changes show after you restart. While changing the code, npm run dev -- --hot shows them as you save.\n',
    )
}

main()

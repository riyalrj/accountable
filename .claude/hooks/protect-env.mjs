// Claude Code PreToolUse hook: stops Claude from changing .env, which holds the
// app's keys. A file tool is blocked when its path is a file named .env. A
// shell command is blocked when it names .env at all, because the hook can't
// tell from a command whether it writes to the file. .env.example stays open.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell'])
// .env as a whole file name, so not .env.example, .envrc or app.env.
const NAMES_ENV = /(^|[\s"'`=/\\:;|&(<>])\.env(?=$|[\s"'`;|&)<>])/

const ASK = 'Ask the user to make the change to .env themselves.'

/** Why the tool call is blocked, or null when it doesn't touch .env. */
export function blockReason({ tool_name: tool, tool_input: input = {} }) {
  if (FILE_TOOLS.has(tool)) {
    const path = input.file_path ?? input.notebook_path ?? ''
    if (path.split(/[\\/]/).pop() === '.env') return `.env holds the app's keys, so Claude can't change it. ${ASK}`
  }
  if (SHELL_TOOLS.has(tool) && NAMES_ENV.test(input.command ?? '')) {
    return `This command names .env, which holds the app's keys. Commands that name .env are blocked, because they could change it. ${ASK}`
  }
  return null
}

function readInput(text) {
  try {
    return JSON.parse(text)
  } catch {
    // Input that can't be read is blocked if it mentions .env anywhere.
    return { tool_name: 'Bash', tool_input: { command: text } }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const reason = blockReason(readInput(readFileSync(0, 'utf8')))
  if (reason) {
    const decision = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason }
    console.log(JSON.stringify({ hookSpecificOutput: decision }))
  }
}

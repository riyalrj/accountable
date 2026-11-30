// Claude Code hook (PreToolUse): stops Claude from changing .env, where the user's own keys are.
// Edit, Write and NotebookEdit are blocked when the file they change is named .env, in any folder.
// A Bash or PowerShell command is blocked when it names .env at all, because a shell can write a file
// in too many ways to tell a read from a write. .env.example, .envrc and process.env are fine.
// Exit code 2 blocks the tool call and shows Claude the message on stderr. .claude/settings.json sets
// onFailure to "block", so the call is blocked too if this script fails.

import { readFileSync, realpathSync } from 'node:fs'
import { win32 } from 'node:path'

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell'])

// .env as a whole name: at the start, or after a space, quote, slash, wildcard or shell symbol, and not
// followed by more of a name (.envrc, .env-local, .env.example).
const NAMES_ENV = /(^|[\s"'`=:;,|&<>(){}[\]\\/*?])\.env(?![\w-]|\.\w)/i

function isEnvFile(path) {
  // Windows ignores case, trailing dots and spaces, and a ":stream" suffix, so ".ENV", ".env." and
  // ".env:x" all change .env. win32.basename splits on both kinds of slash.
  const name = win32
    .basename(path)
    .split(':')[0]
    .replace(/[. ]+$/, '')
    .toLowerCase()
  if (name === '.env') return true
  try {
    // A link to .env under another name.
    return win32.basename(realpathSync(path)).toLowerCase() === '.env'
  } catch {
    return false // the file doesn't exist yet
  }
}

function reasonToBlock({ tool_name: tool, tool_input: input = {} }) {
  if (FILE_TOOLS.has(tool)) {
    const path = input.file_path ?? input.notebook_path ?? ''
    if (path && isEnvFile(path)) return `${path} is a .env file, which holds the user's keys.`
  }
  if (SHELL_TOOLS.has(tool) && NAMES_ENV.test(input.command ?? '')) {
    return "This command names .env, which holds the user's keys, and a shell command that names it could change it."
  }
  return null
}

const reason = reasonToBlock(JSON.parse(readFileSync(0, 'utf8')))
if (reason) {
  process.stderr.write(
    `${reason} This project's hook blocks changes to .env. Don't change it another way: ask the user to make the change.\n`,
  )
  process.exitCode = 2
}

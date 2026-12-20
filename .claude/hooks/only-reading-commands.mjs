// Lets the reviewer subagent run only shell commands that read. Its tool list can't limit Bash.
import { json } from "node:stream/consumers";

const PROGRAMS = ["git", "grep", "cat", "head", "tail", "wc", "ls", "cut", "echo", "cd"];
const GIT_COMMANDS = [
  ...["diff", "log", "show", "status", "blame", "grep", "shortlog", "branch"],
  ...["ls-files", "ls-tree", "cat-file", "merge-base", "rev-parse", "rev-list"],
];
const BRANCH_OPTIONS = ["--show-current", "--list", "--all", "-a", "-r", "-v", "-vv"];
// --output writes a file, and git grep's -O or --open-files-in-pager runs a program. Git accepts
// them shortened too.
const WRITES_OR_RUNS = /^--o[pu]/;
const OPENS_A_PROGRAM = /^-\w*O/;

const QUOTED = /\\[^]|'[^']*'|"(\\[^]|[^"\\])*"/g;
const HARMLESS_REDIRECT = /(\d|&)?>\s*\/dev\/null(?![^\s;&|])|2>&1(?![^\s;&|])/g;
// Redirects, commands inside commands, variables, comments and quotes that never close.
const HIDES_SOMETHING = /[<>(){}`#'"\\]|\$(?=[\w@*?!$-])/;

// Takes off the quotes as the shell does, with a dot for each character that they make harmless.
// Inside double quotes the shell still acts on a $, a ` and a $( or ${, so those stay.
function unquote(text) {
  const special = text.startsWith('"') ? /[\s;&|<>)}#']|(?<!\$)[({]/g : /[\s;&|<>(){}`#'"$]/g;
  return text
    .replace(/\\\n/g, "")
    .replace(/^(['"])([^]*)\1$/, "$2")
    .replace(/\\/g, "")
    .replace(special, ".");
}

function gitOnlyReads([command, ...options]) {
  if (!GIT_COMMANDS.includes(command) || options.some((option) => WRITES_OR_RUNS.test(option))) {
    return false;
  }
  if (command === "grep") return !options.some((option) => OPENS_A_PROGRAM.test(option));
  return command !== "branch" || options.every((option) => BRANCH_OPTIONS.includes(option));
}

function onlyReads(line) {
  const plain = line.replace(QUOTED, unquote).replace(HARMLESS_REDIRECT, "");
  const commands = plain.split(/[;&|\n]+/).filter((command) => command.trim());
  return (
    !HIDES_SOMETHING.test(plain) &&
    commands.every((command) => {
      const [program, ...options] = command.trim().split(/\s+/);
      if (program === "git") return gitOnlyReads(options.filter((it) => it !== "--no-pager"));
      return PROGRAMS.includes(program);
    })
  );
}

const { tool_input: toolInput } = await json(process.stdin);

if (!onlyReads(toolInput.command)) {
  console.error(
    `Blocked: you only run commands that read. Use ${PROGRAMS.join(", ")}, joined with |, && or ;. ` +
      `For git, use ${GIT_COMMANDS.join(", ")}. Leave out redirects, variables, comments and $(), ` +
      "and put a search pattern in single quotes. The Read, Grep and Glob tools work too.",
  );
  process.exitCode = 2;
}

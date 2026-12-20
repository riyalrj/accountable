// Runs the quick checks when the agent finishes a turn, and sends a failure back for it to fix.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { json } from "node:stream/consumers";

const root = resolve(import.meta.dirname, "../..");
const { stop_hook_active: alreadySentBack, background_tasks: running = [] } = await json(
  process.stdin,
);

// Two checks at once fail each other. This runs again when the other one finishes, because Claude
// Code starts a new turn for its result.
const isChecking = running.some(({ command = "" }) => /\bnpm (run )?(check|test)\b/.test(command));

// Each line starts with the names of its checks, such as "[static] [lint] [eslint] ". The ones that
// passed are left out, so that the error is easy to find.
function failuresIn(output) {
  const lines = output.split("\n");
  const failed = lines
    .filter((line) => / exited with code (?!0\b)/.test(line))
    .map((line) => line.match(/^(\[[\w-]+\] )*/)[0]);
  const innermost = failed.filter(
    (name) => !failed.some((other) => other !== name && other.startsWith(name)),
  );
  return lines.filter((line) => innermost.some((name) => line.startsWith(name))).join("\n");
}

// Only once a turn, so a failure that can't be fixed doesn't loop forever.
if (!alreadySentBack && !isChecking) {
  const check = spawnSync("npm run check:quick", { cwd: root, shell: true, encoding: "utf8" });
  if (check.status !== 0) {
    console.error(
      "npm run check:quick failed. Fix the cause, then run it yourself until it passes, " +
        "because this hook only sends you back once a turn.\n",
    );
    console.error(failuresIn(check.stdout) || check.stdout + check.stderr);
    process.exitCode = 2;
  }
}

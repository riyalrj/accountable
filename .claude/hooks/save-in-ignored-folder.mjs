// Keeps what the ui-check subagent saves in .playwright-mcp/. The browser tools can save over any
// file in the project, and a name without a folder lands in its root.
import { posix } from "node:path";
import { json } from "node:stream/consumers";

const FOLDER = ".playwright-mcp/";

const { tool_input: toolInput } = await json(process.stdin);
const { filename } = toolInput;

if (filename && !posix.normalize(filename.replaceAll("\\", "/")).startsWith(FOLDER)) {
  console.error(`Blocked: start the filename with ${FOLDER}, such as ${FOLDER}deals-dark.png.`);
  process.exitCode = 2;
}

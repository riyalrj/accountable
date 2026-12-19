// Stops the agent from changing a .env file, with its editing tools or with a shell command.
import { win32 } from "node:path";
import { json } from "node:stream/consumers";

const ENV_FILE = String.raw`(?<![\w.-])\.env(?![\w.-])`;
const NAMES_ENV = new RegExp(ENV_FILE, "i");
const REDIRECTS_TO_ENV = new RegExp(
  String.raw`>\|?\s*("[^"]*|'[^']*|[^\s"'<>|;&]*)${ENV_FILE}`,
  "i",
);
const CHANGES_FILES = new RegExp(
  String.raw`(?<![\w-])(tee|cp|mv|rm|ln|dd|sed|perl|touch|truncate|copy|move|del|ren` +
    String.raw`|(set|add|clear)-content|out-file|tee-object|(new|copy|move|remove|rename)-item)(?![\w-])` +
    String.raw`|write(?!-)|append|unlink|open\(`,
  "i",
);

// Splits "a && b; c | d" into its commands, leaving quoted text whole.
const commandsIn = (line) => line.match(/("[^"]*"|'[^']*'|[^;&|"'])+/g) ?? [];

const changesEnv = ({ file_path: file = "", command = "" }) =>
  win32.basename(file).toLowerCase() === ".env" ||
  REDIRECTS_TO_ENV.test(command) ||
  commandsIn(command).some((part) => NAMES_ENV.test(part) && CHANGES_FILES.test(part));

const { tool_input: toolInput } = await json(process.stdin);

if (changesEnv(toolInput)) {
  console.error(
    "Blocked: .env holds the user's own keys, so only they change it. " +
      "Tell them what to add or change, and don't try another way.",
  );
  process.exitCode = 2;
}

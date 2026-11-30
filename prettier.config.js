/** @type {import('prettier').Config} */
export default {
  semi: false,
  singleQuote: true,
  printWidth: 120,
  // Git stores LF but checks files out with CRLF on Windows, so each file keeps the endings it has.
  endOfLine: 'auto',
}

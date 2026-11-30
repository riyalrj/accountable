import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// A function with more paths through it than this is hard to read and to test.
const MAX_COMPLEXITY = 15

export default defineConfig([
  // Course material is kept as it arrives, so updates from the course merge cleanly.
  globalIgnores(['**/dist/', '**/coverage/', 'tmp/', '.venv/', 'course/', 'community_contributions/']),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: { complexity: ['error', MAX_COMPLEXITY] },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['docs/mockups/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  // Last, so formatting is left to Prettier.
  prettier,
])

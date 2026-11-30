/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dates that land a day early only show up west of UTC, so the unit tests run there.
const TEST_TIMEZONE = 'America/Los_Angeles'
process.env.TZ ??= TEST_TIMEZONE

const apiUrl = process.env.ACCOUNTABLE_API_URL ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: apiUrl, changeOrigin: true },
    },
  },
  // npm run dev serves a production build with vite preview, at the same address. It takes the
  // host, strictPort and /api proxy from server above.
  preview: { port: 5173 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    env: { TZ: TEST_TIMEZONE },
    css: false,
    // The page tests fill in whole forms in jsdom, which can take several seconds while every file runs at once.
    testTimeout: 15_000,
    // A test.only left in by mistake would skip the rest of its file and pass, so it fails the run instead.
    allowOnly: false,
    // Used by npm test, which passes --coverage. A single test file run by hand skips it.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      reporter: [['text', { skipFull: true }], 'html'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})

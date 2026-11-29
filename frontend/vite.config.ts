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
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    env: { TZ: TEST_TIMEZONE },
    css: false,
    // A test.only left in by mistake would skip the rest of its file and pass, so it fails the run instead.
    allowOnly: false,
  },
})

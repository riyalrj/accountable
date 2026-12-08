import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Ports come from the environment, so the tests can run their own copy
// beside the user's (docs/TECH_STACK.md).
const apiPort = process.env.ACCOUNTABLE_API_PORT || '8000'
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT || '5173')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Every library is bundled when the server starts. Otherwise a page that
  // imports one the cached bundle lacks makes Vite re-bundle mid-load, failing
  // the page's first requests with "504 Outdated Optimize Dep".
  optimizeDeps: {
    include: [
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      '@hookform/resolvers/zod',
      '@tanstack/react-query',
      '@tanstack/react-table',
      'cmdk',
      'date-fns',
      'lucide-react',
      'radix-ui',
      'react',
      'react/jsx-dev-runtime',
      'react-dom/client',
      'react-hook-form',
      'react-router',
      'recharts',
      'sonner',
      'zod',
    ],
  },
  server: {
    // 127.0.0.1, not localhost, so IPv4 and IPv6 can't disagree (plan risk 7).
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
    // A browser-like page, so components can be rendered and clicked.
    environment: 'jsdom',
    // A test.only left in by mistake fails the run instead of quietly
    // skipping every other test.
    allowOnly: false,
    restoreMocks: true,
    // On with --coverage, which npm test uses. Below 80% fails the run.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/test/**'],
      reporter: [['text', { skipFull: true }], 'text-summary'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
})

import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/instrument-serif'
// styles.css is linked from index.html, so it loads before the app draws.

import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import { App } from './App'
import { makeQueryClient } from './lib/queries'

const queryClient = makeQueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            fontFamily: 'var(--font-sans)',
            color: 'var(--color-ink)',
            background: 'var(--color-raised)',
            borderRadius: '12px',
            border: '0',
            boxShadow: 'var(--shadow-pop)',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
)

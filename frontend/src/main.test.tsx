import { screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { sampleApi } from './test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('starts the app in the page’s root element', async () => {
  sampleApi()
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)

  await import('./main')

  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  expect(root).toContainElement(screen.getByRole('heading', { name: 'Dashboard' }))
})

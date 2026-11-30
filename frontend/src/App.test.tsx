import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from './test/helpers'
import { sampleApi } from './test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the app', () => {
  it('moves between sections from the sidebar', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/')
    await user.click(screen.getByRole('link', { name: 'Pipeline' }))
    expect(await screen.findByRole('heading', { name: 'Pipeline' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Organizations' }))
    expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
  })

  it("says when there's no page at an address", async () => {
    sampleApi()
    renderApp('/nowhere')
    expect(await screen.findByRole('heading', { name: "There's no page at this address" })).toBeInTheDocument()
  })
})

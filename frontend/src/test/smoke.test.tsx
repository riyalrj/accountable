import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Sidebar } from '../components/Sidebar'

describe('smoke', () => {
  it('runs in a US timezone, so dates a day early show up', () => {
    expect(new Date(2026, 10, 29).getTimezoneOffset()).toBe(480)
  })

  it('marks the current section in the sidebar', () => {
    render(
      <MemoryRouter initialEntries={['/deals']}>
        <Sidebar />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })
})

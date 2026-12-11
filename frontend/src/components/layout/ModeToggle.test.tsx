import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { THEME_KEY } from '../../lib/theme'
import { fakeApi } from '../../test/fakeApi'
import { renderApp } from '../../test/render'

// R-MODE-1 and R-MODE-2: the "Dark mode" toggle at the foot of the rail.

const html = document.documentElement

function toggle() {
  return within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Dark mode' })
}

describe('the mode toggle', () => {
  it.each([
    '/',
    '/organizations',
    '/contacts',
    '/deals',
    '/organizations/1',
    '/contacts/1',
    '/deals/1',
    '/pipeline',
    '/nowhere',
  ])('is in the rail on %s', (path) => {
    fakeApi({})
    renderApp(path)
    expect(toggle()).toBeInTheDocument()
  })

  it('switches to dark mode and back, and remembers each choice', async () => {
    fakeApi({})
    const { user } = renderApp('/nowhere')
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle())
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    await user.click(toggle())
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')
    expect(html).not.toHaveAttribute('data-theme')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
  })

  it('switches with Enter and Space, and keeps focus', async () => {
    fakeApi({})
    const { user } = renderApp('/nowhere')
    toggle().focus()

    await user.keyboard('{Enter}')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(toggle()).toHaveFocus()

    await user.keyboard(' ')
    expect(html).not.toHaveAttribute('data-theme')
    expect(toggle()).toHaveFocus()
  })

  it('starts pressed when the page opened in dark mode', () => {
    html.dataset.theme = 'dark'
    fakeApi({})
    renderApp('/nowhere')
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
  })

  it('still works when the browser won’t store the choice, and logs nothing', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    })
    const logged = vi.spyOn(console, 'error')
    const warned = vi.spyOn(console, 'warn')
    fakeApi({})
    const { user } = renderApp('/nowhere')

    await user.click(toggle())
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    expect(html).toHaveAttribute('data-theme', 'dark')
    await user.click(toggle())
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')
    expect(html).not.toHaveAttribute('data-theme')
    expect(logged).not.toHaveBeenCalled()
    expect(warned).not.toHaveBeenCalled()
  })
})

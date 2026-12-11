import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { THEME_KEY, currentTheme, setTheme } from './theme'

// R-MODE-2 and decision 11: the mode lives on <html> and in localStorage.

const html = document.documentElement

describe('the mode', () => {
  it('is light unless <html> says dark', () => {
    expect(currentTheme()).toBe('light')
    html.dataset.theme = 'dark'
    expect(currentTheme()).toBe('dark')
  })

  it('switches the page and remembers the choice', () => {
    setTheme('dark')
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    setTheme('light')
    expect(html).not.toHaveAttribute('data-theme')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
  })

  it('still switches when the browser won’t store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    })
    expect(() => setTheme('dark')).not.toThrow()
    expect(html).toHaveAttribute('data-theme', 'dark')
    expect(() => setTheme('light')).not.toThrow()
    expect(html).not.toHaveAttribute('data-theme')
  })
})

describe('the script in index.html', () => {
  const page = new DOMParser().parseFromString(
    readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8'),
    'text/html',
  )
  const inline = [...page.head.querySelectorAll('script:not([src])')]
  const script = inline[0]?.textContent ?? ''

  it('runs in <head> before anything is drawn, with the stylesheet linked there too', () => {
    // A plain script, not a module, so it runs as soon as it's read.
    expect(inline).toHaveLength(1)
    expect(inline[0].getAttribute('type')).toBeNull()
    expect(page.head.querySelector('link[rel="stylesheet"][href="/src/styles.css"]')).not.toBeNull()
  })

  it('sets dark mode only when THEME_KEY holds dark', () => {
    for (const stored of ['light', 'Dark', 'true', '']) {
      localStorage.setItem(THEME_KEY, stored)
      new Function(script)()
      expect(html, `stored "${stored}"`).not.toHaveAttribute('data-theme')
    }
    localStorage.setItem(THEME_KEY, 'dark')
    new Function(script)()
    expect(html).toHaveAttribute('data-theme', 'dark')
  })

  it('opens light when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    })
    expect(() => new Function(script)()).not.toThrow()
    expect(html).not.toHaveAttribute('data-theme')
  })
})

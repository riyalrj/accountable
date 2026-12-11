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
  const page = readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8')
  const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? ''

  it('reads the same key, inside try, and only accepts dark', () => {
    expect(script).toContain(`'${THEME_KEY}'`)
    expect(script).toMatch(/try \{[\s\S]*localStorage\.getItem[\s\S]*\} catch/)
    expect(script).toContain("=== 'dark'")
  })

  it('comes before the stylesheet and the app', () => {
    const at = (text: string) => page.indexOf(text)
    expect(at('<script>')).toBeGreaterThan(0)
    expect(at('<script>')).toBeLessThan(at('<link rel="stylesheet" href="/src/styles.css"'))
    expect(at('<link rel="stylesheet" href="/src/styles.css"')).toBeLessThan(at('/src/main.tsx'))
  })

  it('sets dark mode from storage, and leaves light mode alone', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    new Function(script)()
    expect(html).toHaveAttribute('data-theme', 'dark')

    html.removeAttribute('data-theme')
    localStorage.setItem(THEME_KEY, 'light')
    new Function(script)()
    expect(html).not.toHaveAttribute('data-theme')
  })

  it('opens light when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    })
    expect(() => new Function(script)()).not.toThrow()
    expect(html).not.toHaveAttribute('data-theme')
  })
})

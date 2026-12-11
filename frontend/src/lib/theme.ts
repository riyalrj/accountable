// Light or dark mode (decision 11, R-MODE-2). The data-theme attribute on
// <html> is the one source of truth on the page: the script in index.html
// sets it from storage before the page draws, and setTheme changes it.

export type Theme = 'light' | 'dark'

/** The localStorage key. index.html's script reads the same one. */
export const THEME_KEY = 'accountable-theme'

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** Switches the page at once and remembers the choice in this browser. */
export function setTheme(mode: Theme): void {
  const root = document.documentElement
  if (mode === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    // The browser won't store it: the mode still changes until a reload.
  }
}

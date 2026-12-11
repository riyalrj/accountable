import { Moon } from 'lucide-react'
import { useState } from 'react'
import { currentTheme, setTheme } from '../../lib/theme'

/** "Dark mode" at the foot of the rail: a toggle button with the moon above
 * its name, like the sections. The moon turns Sea Green when it's on
 * (spec 3.7, R-MODE-1). */
export function ModeToggle() {
  // index.html's script has already set the page's mode from storage.
  const [dark, setDark] = useState(() => currentTheme() === 'dark')

  function toggle() {
    setTheme(dark ? 'light' : 'dark')
    setDark(!dark)
  }

  return (
    <button
      type="button"
      aria-pressed={dark}
      onClick={toggle}
      className="grid w-full justify-items-center gap-[5px] rounded-card px-0.5 pt-2.5 pb-[9px] text-xs font-medium hover:bg-page"
    >
      <Moon size={21} strokeWidth={1.8} aria-hidden="true" className={`mb-[4.4px] ${dark ? 'text-sea-green' : ''}`} />
      Dark mode
    </button>
  )
}

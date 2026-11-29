import { useRef } from 'react'

/**
 * Remembers what had focus when a dialog opened, so closing it can put focus back.
 * Radix only does this for its own Trigger, and our dialogs are also opened from row buttons.
 */
export function useReturnFocus(open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    returnTo.current = document.activeElement as HTMLElement | null
  }
  wasOpen.current = open

  return (event: Event) => {
    const target = returnTo.current
    if (target && target.isConnected) {
      event.preventDefault()
      target.focus()
    }
  }
}

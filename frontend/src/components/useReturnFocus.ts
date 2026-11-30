import { useLayoutEffect, useRef } from 'react'

/**
 * Remembers what had focus when a dialog opened, so closing it can put focus back.
 * Radix only does this for its own Trigger, and our dialogs are also opened from row buttons.
 */
export function useReturnFocus(open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null)

  // A layout effect runs before Radix moves focus into the dialog, which it does in an ordinary effect.
  useLayoutEffect(() => {
    if (open) returnTo.current = document.activeElement as HTMLElement | null
  }, [open])

  return (event: Event) => {
    const target = returnTo.current
    if (target && target.isConnected) {
      event.preventDefault()
      target.focus()
    }
  }
}

import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// A page test can take three times as long while every file runs at once with coverage, which outlasts
// the default one-second wait for something to appear.
configure({ asyncUtilTimeout: 5_000 })

// Each page scrolls to the top when it opens, which jsdom doesn't do.
window.scrollTo = () => {}

// jsdom has no ResizeObserver, and the charts size themselves with one. This one reports a fixed size
// as soon as it starts watching, so the charts draw.
class FixedSizeObserver {
  callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }

  observe(target: Element) {
    const entry = { target, contentRect: { width: 800, height: 240 } } as unknown as ResizeObserverEntry
    this.callback([entry], this as unknown as ResizeObserver)
  }

  unobserve() {}

  disconnect() {}
}

globalThis.ResizeObserver ??= FixedSizeObserver as unknown as typeof ResizeObserver

// Radix Select scrolls to the chosen option and captures the pointer, which jsdom doesn't do.
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

afterEach(() => {
  cleanup()
})

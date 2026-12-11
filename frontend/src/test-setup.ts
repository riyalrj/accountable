// Run the unit tests in a US time zone, so a date read as UTC midnight shows
// up as the day before (plan risk 5).
process.env.TZ = 'America/Los_Angeles'

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// What jsdom leaves out and the components use. Every element measures
// 640 by 480, so charts draw and the pipeline's columns draw their cards.
const RECT = { x: 0, y: 0, top: 0, left: 0, width: 640, height: 480, right: 640, bottom: 480 }
Element.prototype.getBoundingClientRect = function () {
  return { ...RECT, toJSON: () => RECT } as DOMRect
}
// The pipeline's virtual lists read these rather than the rect.
for (const [name, value] of Object.entries({
  clientWidth: RECT.width,
  clientHeight: RECT.height,
  offsetWidth: RECT.width,
  offsetHeight: RECT.height,
})) {
  Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value })
}
Element.prototype.scrollIntoView = function () {}
Element.prototype.scrollTo = function () {} as typeof Element.prototype.scrollTo
Element.prototype.hasPointerCapture = () => false
Element.prototype.setPointerCapture = () => undefined
Element.prototype.releasePointerCapture = () => undefined

class ResizeObserverStub {
  private callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe(target: Element) {
    const size = [{ inlineSize: RECT.width, blockSize: RECT.height }]
    const entry = { target, contentRect: RECT, borderBoxSize: size, contentBoxSize: size }
    this.callback([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver)
  }
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }) as MediaQueryList

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  // Each test starts in light mode with nothing stored (R-MODE-2).
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

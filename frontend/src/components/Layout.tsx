import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Sidebar } from './Sidebar'

export function Layout() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="grid min-h-screen grid-cols-[224px_minmax(0,1fr)] py-4 pl-4">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
        className="sr-only-focusable fixed top-4 left-4 z-50 rounded-lg bg-panel px-3 py-2 font-semibold shadow-panel"
      >
        Skip to content
      </a>
      <Sidebar />
      <main id="main" ref={main} tabIndex={-1} className="min-w-0 px-8 pt-3 pb-5 outline-none">
        <Outlet />
      </main>
    </div>
  )
}

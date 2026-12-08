import { CircleAlert } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { api, server } from '../../lib/api'

/** Shown when the API can't be reached (spec 3.7). Checks /api/health on load
 * and every few seconds while the server is away. */
export function ServerBanner() {
  const reachable = useSyncExternalStore(server.subscribe, server.isReachable)

  useEffect(() => {
    api('/health').catch(() => undefined)
  }, [])

  useEffect(() => {
    if (reachable) return
    const timer = window.setInterval(() => {
      api('/health').catch(() => undefined)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [reachable])

  if (reachable) return null
  return (
    <div
      role="alert"
      className="mb-4 flex items-center gap-3 rounded-panel bg-raspberry-strong px-5 py-3.5 font-semibold text-white"
    >
      <CircleAlert size={20} aria-hidden="true" />
      Can't reach the Accountable server. Check that it's running.
    </div>
  )
}

import { Building2, Check, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { NavLink } from 'react-router'
import { ModeToggle } from './ModeToggle'

const SECTIONS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/deals', label: 'Deals', icon: CircleDollarSign, end: false },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban, end: false },
]

/** The fixed rail in the panel color: the wordmark, the five sections, and
 * the mode toggle at its foot, kept at the bottom of the window (spec 3.7).
 * At least the window's height rather than exactly it: in a window shorter
 * than the rail, the rail runs on and its foot is reached by scrolling. */
export function Rail() {
  return (
    <nav aria-label="Sections" className="bg-panel">
      <div className="sticky top-0 flex min-h-screen flex-col px-2.5 py-5">
        <div className="mb-[22px] grid justify-items-center gap-1.5 text-xs font-bold">
          <span className="grid size-10 place-items-center rounded-card bg-band text-sea-green" aria-hidden="true">
            <Check size={20} strokeWidth={3} />
          </span>
          Accountable
        </div>
        <ul className="grid gap-1.5">
          {SECTIONS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `group grid justify-items-center gap-[5px] rounded-card px-0.5 pt-2.5 pb-[9px] text-xs no-underline ${
                    isActive ? 'bg-band font-semibold text-white' : 'font-medium hover:bg-page'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={21}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className={`mb-[4.4px] ${isActive ? 'text-sea-green' : ''}`}
                    />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-auto">
          <ModeToggle />
        </div>
      </div>
    </nav>
  )
}

import { Building2, CircleDollarSign, KanbanSquare, LayoutGrid, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'

const LINKS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/deals', label: 'Deals', icon: CircleDollarSign },
  { to: '/pipeline', label: 'Pipeline', icon: KanbanSquare },
]

export function Sidebar() {
  return (
    <aside className="sticky top-4 flex h-[calc(100vh-32px)] flex-col rounded-sidebar bg-panel px-3 py-[22px] shadow-panel">
      <div className="flex items-center gap-2.5 px-3 pt-0.5 pb-[26px] text-lg font-bold">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg bg-ink text-[15px] text-sea">
          A
        </span>
        <span>Accountable</span>
      </div>
      <nav aria-label="Sections">
        <ul>
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `mb-0.5 flex items-center gap-3 rounded-card px-3 py-2.5 font-medium ${
                    isActive ? 'bg-ink font-semibold text-white' : 'hover:bg-mist-fill'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden="true" className={`size-[18px] ${isActive ? 'text-sea' : ''}`} />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

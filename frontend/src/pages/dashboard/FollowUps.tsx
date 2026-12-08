import { addDays, parseISO } from 'date-fns'
import { Check, FileText, Mail, Phone } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Panel } from '../../components/layout/Panel'
import { useMarkDone } from '../../components/timeline/markDone'
import { shortDate, todayIso } from '../../lib/format'
import type { Dashboard, FollowUp } from '../../lib/types'

const TYPE_ICONS = { note: FileText, call: Phone, email: Mail }

type Group = 'overdue' | 'today' | 'week'

function Item({ item, group, onDone }: { item: FollowUp; group: Group; onDone: (id: number) => void }) {
  const Icon = TYPE_ICONS[item.type]
  const record = item.deal ?? item.contact
  const to = item.deal ? `/deals/${item.deal.id}` : item.contact ? `/contacts/${item.contact.id}` : null
  return (
    <li className="group -mx-2 grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-3 rounded-lg p-2 hover:bg-page">
      <button
        type="button"
        className="done-btn"
        aria-label={`Mark done: ${item.description}`}
        data-follow-up={item.id}
        onClick={() => onDone(item.id)}
      >
        <Check size={12} strokeWidth={3} aria-hidden="true" />
      </button>
      <div className="min-w-0">
        <p className="text-sm leading-[1.35] font-medium">{item.description}</p>
        {record && (
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
            <Icon size={13} aria-hidden="true" />
            {to ? (
              <Link to={to} className="no-underline hover:underline">
                {record.name}
              </Link>
            ) : (
              record.name
            )}
          </p>
        )}
      </div>
      <span
        className={`text-[13px] whitespace-nowrap ${group === 'overdue' ? 'font-semibold text-raspberry-strong' : 'text-ink-muted'}`}
      >
        {group === 'today' ? 'Today' : shortDate(item.follow_up_date)}
      </span>
    </li>
  )
}

const GROUPS: Array<{ key: Group; title: string }> = [
  { key: 'overdue', title: 'Overdue' },
  { key: 'today', title: 'Today' },
  { key: 'week', title: 'Next 7 days' },
]

/** Follow-ups that aren't done: Overdue, Today and Next 7 days, oldest first,
 * each marked done in place (R-DASH-6). */
export function FollowUps({ data }: { data: Dashboard }) {
  const markDone = useMarkDone()
  const { follow_ups: followUps } = data
  const all = GROUPS.flatMap((g) => followUps[g.key])
  // After marking one done it leaves the list, so focus moves to the next
  // one, or to the heading when it was the last.
  const focusNext = useRef<number | null | undefined>(undefined)

  useEffect(() => {
    const next = focusNext.current
    if (next === undefined) return
    focusNext.current = undefined
    const target =
      (next !== null && document.querySelector<HTMLElement>(`[data-follow-up="${next}"]`)) ||
      document.getElementById('follow-ups-title')
    target?.focus()
  }, [data])

  function done(id: number) {
    const index = all.findIndex((f) => f.id === id)
    markDone.mutate(id, {
      onSuccess: () => {
        focusNext.current = all[index + 1]?.id ?? all[index - 1]?.id ?? null
      },
    })
  }

  const until = shortDate(todayIso(addDays(parseISO(data.today), 7)))
  return (
    <Panel title="Follow-ups" titleId="follow-ups-title" sub="Due in the next 7 days, oldest first">
      {all.length === 0 ? (
        <p className="text-sm text-ink-muted">Nothing is due in the next 7 days.</p>
      ) : (
        GROUPS.filter((g) => followUps[g.key].length > 0).map((g) => (
          <div key={g.key} className="mt-4 first:mt-0" data-testid={`follow-ups-${g.key}`}>
            <h3
              className={`mb-0.5 text-[13px] font-semibold ${g.key === 'overdue' ? 'text-raspberry-strong' : 'text-ink-muted'}`}
            >
              {g.title} ({followUps[g.key].length})
            </h3>
            <ul>
              {followUps[g.key].map((item) => (
                <Item key={item.id} item={item} group={g.key} onDone={done} />
              ))}
            </ul>
          </div>
        ))
      )}
      {followUps.later > 0 && (
        <p className="mt-3 text-[13px] text-ink-muted">
          {followUps.later} more due after {until}
        </p>
      )}
    </Panel>
  )
}

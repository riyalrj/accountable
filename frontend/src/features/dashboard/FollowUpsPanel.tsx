import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Checkbox } from '../../components/Checkbox'
import { Dot } from '../../components/Badge'
import { Panel } from '../../components/Panel'
import { useToast } from '../../components/Toaster'
import { patch } from '../../lib/api'
import { dueText } from '../../lib/format'
import { refreshAfterChange } from '../../lib/queries'
import { ALERT, STAGE_STYLE } from '../../lib/stageStyle'
import type { FollowUp } from '../../lib/types'
import { TYPE_NAMES } from '../activities/ActivityForm'
import { TYPE_ICONS } from '../activities/TimelineEntry'

type Props = { overdue: FollowUp[]; comingUp: FollowUp[] }

export function FollowUpsPanel({ overdue, comingUp }: Props) {
  const client = useQueryClient()
  const toast = useToast()
  // Marked done here: hidden at once, before the dashboard reloads.
  const [done, setDone] = useState<Set<number>>(new Set())

  const markDone = useMutation({
    mutationFn: (item: FollowUp) => patch(`/activities/${item.activity_id}`, { done: true }),
    onMutate: (item) => setDone((current) => new Set(current).add(item.activity_id)),
    onSuccess: () => {
      toast('Marked done')
      return refreshAfterChange(client)
    },
    onError: (_error, item) => {
      setDone((current) => {
        const next = new Set(current)
        next.delete(item.activity_id)
        return next
      })
      toast("Couldn't mark that done. Try again.", 'error')
    },
  })

  const groups = [
    { title: 'Overdue', color: ALERT.fill, items: overdue.filter((f) => !done.has(f.activity_id)) },
    { title: 'Coming up', color: STAGE_STYLE.new.fill, items: comingUp.filter((f) => !done.has(f.activity_id)) },
  ]

  return (
    <Panel title="Follow-ups" sub="Overdue and the next 7 days">
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="mb-3 last:mb-0">
          <h3 className="my-1 flex items-center gap-2 text-[13px] font-semibold">
            <Dot color={group.color} />
            {group.title}
            <span className="num font-medium text-ink-muted">{group.items.length}</span>
          </h3>
          {group.items.length === 0 ? (
            <p className="px-2.5 py-2 text-[13px] text-ink-muted">
              {group.title === 'Overdue' ? 'Nothing overdue.' : 'Nothing due in the next 7 days.'}
            </p>
          ) : (
            <ul>
              {group.items.map((item) => {
                const Icon = TYPE_ICONS[item.type]
                const overdue = item.due_in_days < 0
                return (
                  <li
                    key={item.activity_id}
                    className="grid grid-cols-[18px_16px_minmax(0,1fr)_minmax(0,150px)_112px] items-center gap-3 rounded-lg px-2.5 py-2 odd:bg-row-alt"
                  >
                    <Checkbox
                      checked={false}
                      onCheckedChange={(checked) => checked && markDone.mutate(item)}
                      label={`Mark done: ${item.description}`}
                    />
                    <span className="text-ink-muted">
                      <Icon aria-hidden="true" className="size-4" />
                      <span className="sr-only">{TYPE_NAMES[item.type]}</span>
                    </span>
                    {/* Long text wraps onto a second line, as in mockup C. */}
                    <span className="font-medium break-words">{item.description}</span>
                    <Link
                      to={`/${item.record.kind === 'deal' ? 'deals' : 'contacts'}/${item.record.id}`}
                      className="text-[13px] font-medium break-words text-cerulean-ink hover:underline"
                    >
                      {item.record.name}
                    </Link>
                    <span
                      className={`text-right text-[13px] ${overdue ? 'font-semibold text-raspberry-ink' : 'text-ink-muted'}`}
                    >
                      {dueText(item.due_in_days)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </Panel>
  )
}

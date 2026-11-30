import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { Panel } from '../../components/Panel'
import { EmptyState, LoadError, Loading } from '../../components/States'
import { useToast } from '../../components/useToast'
import { del, patch } from '../../lib/api'
import { activityDeleteMessage } from '../../lib/deleteMessage'
import { refreshAfterChange, useStageNames, useTimeline } from '../../lib/queries'
import type { TimelineItem } from '../../lib/types'
import { ActivityForm } from './ActivityForm'
import { TimelineEntry } from './TimelineEntry'

type Props = { kind: 'contacts' | 'deals'; id: number }

export function Timeline({ kind, id }: Props) {
  const client = useQueryClient()
  const toast = useToast()
  const stageNames = useStageNames()
  const timeline = useTimeline(kind, id)
  const [form, setForm] = useState<{ activity: TimelineItem | null } | null>(null)
  const [deleting, setDeleting] = useState<TimelineItem | null>(null)
  const on = kind === 'contacts' ? { contact_id: id } : { deal_id: id }

  const toggleDone = useMutation({
    mutationFn: ({ item, done }: { item: TimelineItem; done: boolean }) => patch(`/activities/${item.id}`, { done }),
    onSuccess: (_data, { done }) => {
      toast(done ? 'Marked done' : 'Marked not done')
      return refreshAfterChange(client)
    },
    onError: () => toast("Couldn't save that change. Try again.", 'error'),
  })

  const remove = useMutation({
    mutationFn: (item: TimelineItem) => del(`/activities/${item.id}`),
    onSuccess: async () => {
      setDeleting(null)
      toast('Activity deleted')
      await refreshAfterChange(client)
    },
  })

  const items = timeline.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <Panel
      title="Timeline"
      sub={
        <Button variant="primary" size="sm" onClick={() => setForm({ activity: null })}>
          <Plus aria-hidden="true" className="size-4" />
          Log activity
        </Button>
      }
    >
      {timeline.isError ? (
        <LoadError onRetry={() => timeline.refetch()} />
      ) : timeline.isPending ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState>Nothing logged yet.</EmptyState>
      ) : (
        <ol aria-label="Timeline entries">
          {items.map((item) => (
            <TimelineEntry
              key={`${item.kind}-${item.id}`}
              item={item}
              stageNames={stageNames}
              showDeal={kind === 'contacts'}
              onEdit={(activity) => setForm({ activity })}
              onDelete={setDeleting}
              onToggleDone={(activity, done) => toggleDone.mutate({ item: activity, done })}
            />
          ))}
        </ol>
      )}
      {timeline.hasNextPage && (
        <div className="mt-3 flex justify-center">
          <Button size="sm" onClick={() => timeline.fetchNextPage()} disabled={timeline.isFetchingNextPage}>
            {timeline.isFetchingNextPage ? 'Loading' : 'Show more'}
          </Button>
        </div>
      )}
      <ActivityForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        on={on}
        activity={form?.activity ?? null}
      />
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            remove.reset()
          }
        }}
        title="Delete activity"
        message={deleting ? activityDeleteMessage(deleting.type ?? 'note', deleting.at) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
        deleting={remove.isPending}
        error={remove.isError ? "Couldn't delete the activity. Try again." : null}
      />
    </Panel>
  )
}

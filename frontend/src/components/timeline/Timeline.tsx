import { Panel } from '../layout/Panel'
import { useTimeline } from '../../lib/queries'
import { LogActivityForm } from './LogActivityForm'
import { TimelineEntry } from './TimelineEntry'

/** A contact's or deal's timeline: newest first, 50 at a time (R-PAGE-4). */
export function Timeline({ kind, id }: { kind: 'contacts' | 'deals'; id: number }) {
  const timeline = useTimeline(kind, id)
  const entries = timeline.data?.pages.flatMap((page) => page.items) ?? []
  const total = timeline.data?.pages[0]?.total ?? 0
  const target = kind === 'contacts' ? { contact_id: id } : { deal_id: id }

  return (
    <Panel title="Timeline" titleId="timeline-title" sub="Newest first">
      <LogActivityForm target={target} />
      {timeline.isPending ? (
        <p className="mt-4 text-ink-muted">Loading the timeline...</p>
      ) : entries.length === 0 ? (
        <p className="mt-4 text-ink-muted">Nothing has happened yet.</p>
      ) : (
        <ol className="mt-2" aria-label="Timeline entries">
          {entries.map((entry) => (
            <TimelineEntry key={`${entry.kind}-${entry.id}`} entry={entry} onContactPage={kind === 'contacts'} />
          ))}
        </ol>
      )}
      {timeline.hasNextPage && (
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[13px] text-ink-muted">
            Showing {entries.length} of {total}
          </span>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            disabled={timeline.isFetchingNextPage}
            onClick={() => timeline.fetchNextPage()}
          >
            {timeline.isFetchingNextPage ? 'Loading...' : 'Show older'}
          </button>
        </div>
      )}
    </Panel>
  )
}

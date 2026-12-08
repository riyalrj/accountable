import { Link } from 'react-router'
import { Panel } from '../../components/layout/Panel'
import { EntryIcon, TYPE_NAMES } from '../../components/timeline/icons'
import { dayAndTime } from '../../lib/format'
import { stageName } from '../../lib/stages'
import type { Ref, TimelineEntry } from '../../lib/types'

function RecordLink({ record, kind }: { record: Ref | null; kind: 'deals' | 'contacts' }) {
  if (!record?.name) return null
  if (record.id === null) return <strong>{record.name}</strong>
  return (
    <Link to={`/${kind}/${record.id}`} className="font-semibold no-underline hover:underline">
      {record.name}
    </Link>
  )
}

function Title({ entry }: { entry: TimelineEntry }) {
  if (entry.kind === 'stage_change') {
    return (
      <>
        <RecordLink record={entry.deal} kind="deals" /> moved from {stageName(entry.from ?? '')} to{' '}
        {stageName(entry.to ?? '')}
      </>
    )
  }
  if (entry.kind === 'status_change') {
    return (
      <>
        <RecordLink record={entry.contact} kind="contacts" /> became a customer when{' '}
        <RecordLink record={entry.deal} kind="deals" /> was won
      </>
    )
  }
  const type = TYPE_NAMES[entry.type ?? 'note']
  return entry.deal ? (
    <>
      {type} on <RecordLink record={entry.deal} kind="deals" />
    </>
  ) : (
    <>
      {type} with <RecordLink record={entry.contact} kind="contacts" />
    </>
  )
}

/** The 10 newest entries across activities, stage changes and "became a
 * customer", each linking to its record (R-DASH-5). */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <Panel title="Recent activity" titleId="recent-title">
      {entries.length === 0 ? (
        <p className="text-sm text-ink-muted">Nothing has happened yet.</p>
      ) : (
        <ul data-testid="recent">
          {entries.map((entry) => (
            <li key={`${entry.kind}-${entry.id}`} className="grid grid-cols-[34px_minmax(0,1fr)] gap-3 py-[7px]">
              <EntryIcon entry={entry} />
              <div className="min-w-0">
                <p className="text-sm leading-[1.35]">
                  <Title entry={entry} />
                </p>
                {entry.kind === 'activity' && entry.description && (
                  <p className="truncate text-[13px] text-ink-muted">{entry.description}</p>
                )}
                <p className="mt-px text-xs text-ink-muted">{dayAndTime(entry.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

import { Link } from 'react-router'
import { Panel } from '../../components/Panel'
import { EmptyState } from '../../components/States'
import { formatDateTime } from '../../lib/format'
import type { RecentItem } from '../../lib/types'
import { stageChangeText } from '../activities/labels'
import { TypeIcon } from '../activities/TimelineEntry'

export function RecentActivity({ items, names }: { items: RecentItem[]; names: Record<string, string> }) {
  return (
    <Panel title="Recent activity">
      {items.length === 0 ? (
        <EmptyState>Nothing has happened yet.</EmptyState>
      ) : (
        <ul aria-label="Recent activity entries">
          {items.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="grid grid-cols-[30px_minmax(0,1fr)] gap-3 py-[7px]">
              <TypeIcon item={item} />
              <span className="min-w-0">
                <span className="block font-medium break-words">
                  {item.kind === 'stage_change'
                    ? stageChangeText(item.from_stage, item.to_stage!, names)
                    : item.description}
                </span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-ink-muted">
                  <Link
                    to={`/${item.record.kind === 'deal' ? 'deals' : 'contacts'}/${item.record.id}`}
                    className="font-medium text-cerulean-ink hover:underline"
                  >
                    {item.record.name}
                  </Link>
                  <span>{formatDateTime(item.at)}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

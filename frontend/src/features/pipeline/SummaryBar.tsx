import { Plus } from 'lucide-react'
import { Button } from '../../components/Button'
import { money } from '../../lib/format'
import type { Pipeline } from '../../lib/types'

export function SummaryBar({ board, onNewDeal }: { board: Pipeline; onNewDeal: () => void }) {
  const figures: [string, string][] = [
    ['Open pipeline', money(board.open_value)],
    ['Expected revenue', money(board.open_expected)],
    ['Late deals', String(board.late_count)],
  ]
  return (
    <section
      aria-label="Open pipeline"
      className="mb-3.5 flex items-center gap-9 rounded-sidebar bg-ink py-3.5 pr-4 pl-6 text-mist"
    >
      <dl className="flex gap-9">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[12.5px]">{label}</dt>
            <dd className="num text-[20px] leading-7 font-semibold text-white">{value}</dd>
          </div>
        ))}
      </dl>
      <Button variant="primary" className="ml-auto" onClick={onNewDeal}>
        <Plus aria-hidden="true" className="size-4" />
        New deal
      </Button>
    </section>
  )
}

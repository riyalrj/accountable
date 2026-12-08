import { ArrowDown } from 'lucide-react'
import { Fragment } from 'react'
import { money, percent } from '../../lib/format'
import { stage as stageInfo } from '../../lib/stages'
import type { Dashboard } from '../../lib/types'

/** How far deals get: centered bars for the value that reached each stage,
 * with the share that carried on between steps (R-DASH-4, decision 4). Plain
 * bars rather than Recharts, so the pills sit between the rows as text. */
export function Funnel({ steps }: { steps: Dashboard['funnel'] }) {
  const top = steps[0]?.value ?? 0
  if (top === 0) return <p className="text-sm text-ink-muted">No deals were created in the last 12 months.</p>
  return (
    <ol aria-label="Value that reached each stage">
      {steps.map((step) => {
        const info = stageInfo(step.stage)
        const width = step.value > 0 ? Math.max(2, (step.value / top) * 100) : 0
        return (
          <Fragment key={step.stage}>
            <li className="grid grid-cols-[104px_minmax(0,1fr)_100px] items-center gap-3.5">
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="dot" style={{ background: info.color }} aria-hidden="true" />
                {info.name}
              </span>
              <span className="flex justify-center" aria-hidden="true">
                <span className="h-[22px] rounded-md" style={{ width: `${width}%`, background: info.color }} />
              </span>
              <span className="num text-right text-sm font-semibold">{money(step.value)}</span>
            </li>
            {step.carried_on !== null && (
              <li className="flex justify-center py-[5px] sm:mx-[118px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-page px-[9px] py-px text-xs text-ink-muted">
                  <ArrowDown size={12} aria-hidden="true" />
                  {percent(step.carried_on)} carried on
                </span>
              </li>
            )}
          </Fragment>
        )
      })}
    </ol>
  )
}

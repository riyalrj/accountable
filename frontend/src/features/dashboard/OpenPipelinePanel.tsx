// Open pipeline: a stage bar of plain sized blocks, then each open stage's deals, value and expected revenue.

import { Dot } from '../../components/Badge'
import { Panel } from '../../components/Panel'
import { money } from '../../lib/format'
import { STAGE_STYLE } from '../../lib/stageStyle'
import type { StageFigures } from '../../lib/types'
import { pipelineSummary } from './summaries'

type Props = {
  stages: StageFigures[]
  names: Record<string, string>
  openValue: number
  openCount: number
  expected: number
}

export function OpenPipelinePanel({ stages, names, openValue, openCount, expected }: Props) {
  const shown = stages.filter((s) => s.value > 0)
  return (
    <Panel title="Open pipeline" sub="By stage">
      <figure className="m-0">
        <figcaption className="sr-only">{pipelineSummary(stages, names)}</figcaption>
        <div aria-hidden="true" className="mb-3 flex h-3 gap-0.5">
          {shown.map((s, index) => (
            <span
              key={s.stage}
              title={`${names[s.stage]}: ${money(s.value)}`}
              className={`${index === 0 ? 'rounded-l' : ''} ${index === shown.length - 1 ? 'rounded-r' : ''}`}
              style={{ width: `${(s.value / Math.max(openValue, 1)) * 100}%`, background: STAGE_STYLE[s.stage].fill }}
            />
          ))}
          {shown.length === 0 && <span className="w-full rounded bg-mist-fill" />}
        </div>
      </figure>
      <table className="w-full border-separate border-spacing-0 text-[13px] whitespace-nowrap">
        <caption className="sr-only">Open deals by stage</caption>
        <thead>
          <tr className="text-small text-ink-muted">
            <th scope="col" className="px-1.5 py-1.5 text-left font-medium">
              Stage
            </th>
            <th scope="col" className="px-1.5 py-1.5 text-right font-medium">
              Deals
            </th>
            <th scope="col" className="px-1.5 py-1.5 text-right font-medium">
              Value
            </th>
            <th scope="col" className="px-1.5 py-1.5 text-right font-medium">
              Expected
            </th>
          </tr>
        </thead>
        <tbody className="rows">
          {stages.map((s) => (
            <tr key={s.stage}>
              <th scope="row" className="px-1.5 py-2 text-left font-medium">
                <span className="flex items-center gap-2">
                  <Dot color={STAGE_STYLE[s.stage].fill} />
                  {names[s.stage]}
                </span>
              </th>
              <td className="num px-1.5 py-2 text-right">{s.count}</td>
              <td className="num px-1.5 py-2 text-right">{money(s.value)}</td>
              <td className="num px-1.5 py-2 text-right">{money(s.expected)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className="px-1.5 pt-2.5 text-left">
              All open
            </th>
            <td className="num px-1.5 pt-2.5 text-right">{openCount}</td>
            <td className="num px-1.5 pt-2.5 text-right">{money(openValue)}</td>
            <td className="num px-1.5 pt-2.5 text-right">{money(expected)}</td>
          </tr>
        </tfoot>
      </table>
    </Panel>
  )
}

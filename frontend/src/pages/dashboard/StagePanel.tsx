import { StageBar } from '../../components/charts/StageBar'
import { Panel } from '../../components/layout/Panel'
import { count, money, percent } from '../../lib/format'
import { stage as stageInfo } from '../../lib/stages'
import type { Dashboard } from '../../lib/types'

/** Open pipeline by stage: a segmented bar, then each stage's deals, value,
 * expected revenue and share, with a total (R-DASH-3). */
export function StagePanel({ data }: { data: Dashboard }) {
  const total = data.open
  return (
    <Panel title="Open pipeline by stage" titleId="stages-title" sub="Deals in New to Negotiation">
      <StageBar
        parts={data.stages.map((s) => ({ key: s.stage, value: s.value, color: stageInfo(s.stage).color }))}
        height={28}
      />
      <table className="mt-[18px] w-full text-sm" aria-labelledby="stages-title" data-testid="stage-table">
        <thead>
          <tr className="text-right text-xs font-medium text-ink-muted">
            <th scope="col" className="pb-1.5 text-left font-medium">
              Stage
            </th>
            <th scope="col" className="pb-1.5 font-medium">
              Deals
            </th>
            <th scope="col" className="pb-1.5 font-medium">
              Value
            </th>
            <th scope="col" className="pb-1.5 font-medium">
              Expected
            </th>
            <th scope="col" className="pb-1.5 font-medium">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {data.stages.map((s) => {
            const info = stageInfo(s.stage)
            return (
              <tr key={s.stage} className="text-right">
                <th scope="row" className="py-[7px] text-left font-medium">
                  <span className="inline-flex items-center gap-2">
                    <span className="dot" style={{ background: info.color }} aria-hidden="true" />
                    {info.name}
                  </span>
                </th>
                <td className="num py-[7px]">{count(s.count)}</td>
                <td className="num py-[7px]">{money(s.value)}</td>
                <td className="num py-[7px]">{money(s.expected)}</td>
                <td className="num py-[7px]">{total.value > 0 ? percent(s.value / total.value) : '0%'}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="text-right font-semibold">
            <th scope="row" className="pt-3 pb-[7px] text-left">
              Total
            </th>
            <td className="num pt-3 pb-[7px]">{count(total.count)}</td>
            <td className="num pt-3 pb-[7px]">{money(total.value)}</td>
            <td className="num pt-3 pb-[7px]">{money(total.expected)}</td>
            <td className="pt-3 pb-[7px]" />
          </tr>
        </tfoot>
      </table>
    </Panel>
  )
}

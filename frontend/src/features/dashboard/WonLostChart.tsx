// Deals won and lost each month: paired bars, Won in Midnight and Lost in grey, with a legend.

import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { Panel } from '../../components/Panel'
import { formatMonth } from '../../lib/format'
import { GRID, INK_MUTED, LOST_GREY } from '../../lib/stageStyle'
import type { MonthFigures } from '../../lib/types'
import { TooltipBox } from './ChartTooltip'
import { wonLostSummary } from './summaries'

const WON = '#073B4C'

function Legend() {
  return (
    <div className="flex gap-3.5 text-small text-ink-muted" aria-hidden="true">
      <span className="inline-flex items-center gap-1.5">
        <i className="size-2.5 rounded-[3px]" style={{ background: WON }} />
        Won
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="size-2.5 rounded-[3px]" style={{ background: LOST_GREY }} />
        Lost
      </span>
    </div>
  )
}

export function WonLostChart({ months, className = '' }: { months: MonthFigures[]; className?: string }) {
  const data = months.map((m) => ({ ...m, label: formatMonth(m.month, 'MMM') }))
  const most = Math.max(1, ...months.map((m) => Math.max(m.won, m.lost)))
  return (
    <Panel title="Deals won and lost" sub={<Legend />} className={className}>
      <figure className="m-0">
        <figcaption className="sr-only">{wonLostSummary(months)}</figcaption>
        <div aria-hidden="true">
          <BarChart
            responsive
            style={{ width: '100%', height: 250 }}
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -24 }}
            barGap={2}
            barCategoryGap="22%"
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              // Every other month. Letting Recharts decide measures each label, which forces layouts.
              interval={1}
              tick={{ fill: INK_MUTED, fontSize: 12 }}
            />
            <YAxis
              allowDecimals={false}
              // One step of room above the tallest bar, as in mockup C.
              domain={[0, most + 1]}
              axisLine={false}
              tickLine={false}
              tick={{ fill: INK_MUTED, fontSize: 11, fontFamily: 'JetBrains Mono' }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(7, 59, 76, 0.05)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const month = payload[0].payload as MonthFigures
                return (
                  <TooltipBox
                    title={formatMonth(month.month)}
                    rows={[
                      ['Won', month.won, WON],
                      ['Lost', month.lost, LOST_GREY],
                    ]}
                  />
                )
              }}
            />
            <Bar dataKey="won" name="Won" fill={WON} radius={[4, 4, 0, 0]} maxBarSize={9} isAnimationActive={false} />
            <Bar
              dataKey="lost"
              name="Lost"
              fill={LOST_GREY}
              radius={[4, 4, 0, 0]}
              maxBarSize={9}
              isAnimationActive={false}
            />
          </BarChart>
        </div>
      </figure>
    </Panel>
  )
}

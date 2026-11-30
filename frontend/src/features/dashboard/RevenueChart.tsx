// Revenue won by month, on the Midnight hero: a Sea Mist line, with this month's point and value in Sea Green.

import { Area, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonth, money, moneyShort } from '../../lib/format'
import { LOST_GREY, SEA_MIST } from '../../lib/stageStyle'
import type { MonthFigures } from '../../lib/types'
import { TooltipBox } from './ChartTooltip'
import { niceTicks } from './niceTicks'
import { revenueSummary } from './summaries'

const SEA_GREEN = '#06D6A0'
const MIDNIGHT = '#073B4C'

type DotProps = { cx?: number; cy?: number; index?: number; value?: number; last: number }
type MonthPoint = MonthFigures & { label: string; year: string }
type TickProps = { x?: number; y?: number; payload?: { value: string }; index?: number; points: MonthPoint[] }

/** This month's point, with its value beside it. Recharts adds the position props. */
function LastPoint({ cx, cy, index, value, last }: DotProps) {
  if (index !== last || cx === undefined || cy === undefined) return null
  return (
    <g>
      <circle cx={cx} cy={cy} r={5} fill={SEA_GREEN} stroke={MIDNIGHT} strokeWidth={2} />
      <text x={cx + 10} y={cy + 4} fill={SEA_GREEN} className="num" fontSize={12} fontWeight={600}>
        {moneyShort(value ?? 0)}
      </text>
    </g>
  )
}

/** The month, with the year under the first month and under each January. */
function MonthTick({ x, y, payload, index, points }: TickProps) {
  const item = points[index ?? 0]
  const showYear = index === 0 || item?.label === 'Jan'
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={14} textAnchor="middle" fill={LOST_GREY} fontSize={12}>
        {payload?.value}
      </text>
      {showYear && (
        <text dy={30} textAnchor="middle" fill={LOST_GREY} fontSize={12}>
          {item?.year}
        </text>
      )}
    </g>
  )
}

export function RevenueChart({ months }: { months: MonthFigures[] }) {
  const last = months.length - 1
  const ticks = niceTicks(Math.max(0, ...months.map((m) => m.revenue)))
  const data: MonthPoint[] = months.map((m) => ({
    ...m,
    label: formatMonth(m.month, 'MMM'),
    year: formatMonth(m.month, 'yyyy'),
  }))

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{revenueSummary(months)}</figcaption>
      <div aria-hidden="true">
        <ComposedChart
          responsive
          style={{ width: '100%', height: 236 }}
          data={data}
          margin={{ top: 18, right: 52, bottom: 4, left: 4 }}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} stroke="rgba(205, 216, 219, 0.14)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={0}
            height={40}
            tick={<MonthTick points={data} />}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={48}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={(v: number) => moneyShort(v)}
            tick={{ fill: LOST_GREY, fontSize: 11, fontFamily: 'JetBrains Mono' }}
          />
          <Tooltip
            cursor={{ stroke: 'rgba(205, 216, 219, 0.4)' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={formatMonth((payload[0].payload as MonthFigures).month)}
                  rows={[['Revenue won', money((payload[0].payload as MonthFigures).revenue)]]}
                />
              ) : null
            }
          />
          <Area
            type="linear"
            dataKey="revenue"
            fill="rgba(205, 216, 219, 0.07)"
            stroke="none"
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="revenue"
            stroke={SEA_MIST}
            strokeWidth={2}
            dot={(props: Omit<DotProps, 'last'>) => <LastPoint key={`dot-${props.index}`} {...props} last={last} />}
            activeDot={{ r: 5, fill: SEA_MIST, stroke: MIDNIGHT, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </div>
    </figure>
  )
}

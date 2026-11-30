// The sales funnel: stepped bars from New to Won, each with its value on top and its share of
// the stage before underneath its name.

import { Bar, BarChart, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import { Panel } from '../../components/Panel'
import { money, moneyShort } from '../../lib/format'
import { INK, INK_MUTED, STAGE_STYLE } from '../../lib/stageStyle'
import type { FunnelStep } from '../../lib/types'
import { TooltipBox } from './ChartTooltip'
import { funnelSummary } from './summaries'

type Props = { steps: FunnelStep[]; names: Record<string, string> }
type NamedStep = FunnelStep & { name: string }

/** The stage's name, with its share of the stage before underneath. Recharts adds the position props. */
function StageTick({ x, y, index, steps }: { x?: number; y?: number; index?: number; steps: NamedStep[] }) {
  const step = steps[index ?? 0]
  if (!step) return null
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={14} textAnchor="middle" fill={INK} fontSize={12.5} fontWeight={600}>
        {step.name}
      </text>
      <text dy={30} textAnchor="middle" fill={INK_MUTED} fontSize={12} fontFamily="JetBrains Mono">
        {step.share_of_previous === null ? 'Start' : `${step.share_of_previous}%`}
      </text>
    </g>
  )
}

export function FunnelChart({ steps, names }: Props) {
  const data: NamedStep[] = steps.map((step) => ({ ...step, name: names[step.stage] ?? step.stage }))

  return (
    <Panel title="Sales funnel" sub="Deals created in the last 12 months">
      <figure className="m-0">
        <figcaption className="sr-only">{funnelSummary(steps, names)}</figcaption>
        <div aria-hidden="true">
          <BarChart
            responsive
            // As in mockup C: the tallest bar is 150 px with room above for its value, and 8 px between bars.
            style={{ width: '100%', height: 232 }}
            data={data}
            margin={{ top: 36, right: 0, bottom: 0, left: 0 }}
            barCategoryGap={4}
            accessibilityLayer={false}
          >
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              interval={0}
              height={46}
              tick={<StageTick steps={data} />}
            />
            <YAxis hide domain={[0, 'dataMax']} />
            <Tooltip
              cursor={{ fill: 'rgba(7, 59, 76, 0.05)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const step = payload[0].payload as FunnelStep & { name: string }
                const previous = steps[steps.findIndex((s) => s.stage === step.stage) - 1]
                return (
                  <TooltipBox
                    title={step.name}
                    rows={[
                      ['Value reached', money(step.value), STAGE_STYLE[step.stage].fill],
                      ...(previous && step.share_of_previous !== null
                        ? ([[`Share of ${names[previous.stage]}`, `${step.share_of_previous}%`]] as [string, string][])
                        : []),
                    ]}
                  />
                )
              }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {data.map((step) => (
                <Cell key={step.stage} fill={STAGE_STYLE[step.stage].fill} />
              ))}
              <LabelList
                dataKey="value"
                position="top"
                formatter={(value: unknown) => moneyShort(Number(value))}
                style={{ fill: INK, fontSize: 12.5, fontWeight: 600, fontFamily: 'JetBrains Mono' }}
              />
            </Bar>
          </BarChart>
        </div>
      </figure>
      <p className="mt-3 text-small text-ink-muted">
        The percentage under each stage is the share of value that moved on from the stage before.
      </p>
    </Panel>
  )
}

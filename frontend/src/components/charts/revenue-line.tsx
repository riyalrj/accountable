import { useId, useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  Tooltip,
  usePlotArea,
  XAxis,
  YAxis,
} from "recharts";

import {
  CHART_SIZE,
  CHART_TEXT,
  type Month,
  monthFigure,
  MonthTick,
  scaleFor,
} from "@/components/charts/months";
import { money, shortMoney } from "@/lib/format";

const COLOR = "var(--color-green-ink)";

/** Revenue won by month. The last stretch is dashed because this month isn't over. */
export function RevenueLine({ months }: { months: Month[] }) {
  const clip = useId();
  const scale = scaleFor(Math.max(...months.map(({ revenue }) => revenue)));
  const figure = useMemo(() => monthFigure(months, ({ revenue }) => money(revenue)), [months]);
  const line = {
    type: "monotone",
    dataKey: "revenue",
    stroke: COLOR,
    strokeWidth: 2.5,
    strokeLinecap: "round",
    isAnimationActive: false,
    activeDot: false,
    dot: false,
  } as const;

  return (
    <ComposedChart
      responsive
      data={months}
      style={CHART_SIZE}
      margin={{ top: 26, right: 0, bottom: 0, left: 0 }}
      aria-label="Revenue won in each of the last 12 months. Use the arrow keys for each month's figure."
    >
      <CartesianGrid vertical={false} stroke="var(--color-line)" />
      <XAxis
        dataKey="month"
        scale="band"
        height={26}
        interval={0}
        axisLine={false}
        tickLine={false}
        tick={<MonthTick now={months.at(-1)!.month} />}
      />
      <YAxis
        width={46}
        domain={[0, scale.at(-1)!]}
        ticks={scale}
        interval={0}
        axisLine={false}
        tickLine={false}
        tickSize={0}
        tickMargin={10}
        tickFormatter={shortMoney}
        tick={{ ...CHART_TEXT, fontSize: 12, fill: "var(--color-quiet)" }}
      />
      <Tooltip content={figure} cursor={{ stroke: "var(--color-mist)" }} isAnimationActive={false} />
      <MonthsSoFar id={clip} count={months.length} />
      <Area {...line} stroke="none" fill="var(--color-green-wash)" fillOpacity={1} />
      <Line {...line} style={{ clipPath: `url(#${clip}-past)` }} />
      <Line {...line} style={{ clipPath: `url(#${clip}-now)` }} strokeDasharray="2 6" />
      <Line {...line} stroke="none" dot={<Marks months={months} />} activeDot={ACTIVE_DOT} />
    </ComposedChart>
  );
}

const ACTIVE_DOT = { r: 5, fill: COLOR, stroke: "white", strokeWidth: 2 };

/**
 * Splits the plot at last month. Both lines are the whole curve, each shown on its own side, so they
 * meet without a kink.
 */
function MonthsSoFar({ id, count }: { id: string; count: number }) {
  const plot = usePlotArea();
  if (!plot) return null;
  const { x, width } = plot;
  const split = x + (width / count) * (count - 1.5);
  return (
    <defs>
      <clipPath id={`${id}-past`}>
        <rect x={0} y={0} width={split} height="100%" />
      </clipPath>
      <clipPath id={`${id}-now`}>
        <rect x={split} y={0} width={x + width - split} height="100%" />
      </clipPath>
    </defs>
  );
}

type MarksProps = { cx?: number; cy?: number; index?: number; months: Month[] };

/** The best month, with its figure, and this month as an open circle */
function Marks({ cx, cy, index, months }: MarksProps) {
  const best = months.reduce((b, { revenue }, i) => (revenue > months[b].revenue ? i : b), 0);
  const isNow = index === months.length - 1;
  if (index !== best && !isNow) return null;
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill={isNow ? "white" : COLOR}
        stroke={isNow ? COLOR : "white"}
        strokeWidth={2}
      />
      {index === best && (
        <text
          x={cx}
          y={Number(cy) - 13}
          textAnchor="middle"
          className="fill-ink text-sm font-semibold"
          style={CHART_TEXT}
        >
          {money(months[best].revenue)}
        </text>
      )}
    </g>
  );
}

import { useId } from "react";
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
  FIGURE_PLACE,
  type Month,
  MonthFigure,
  MonthTick,
  POINT_RADIUS,
  scaleFor,
} from "@/components/charts/months";
import { money, shortMoney } from "@/lib/format";

const COLOR = "var(--color-green-ink)";
const BEHIND = "var(--color-panel)";

/** Revenue won by month. The last stretch is dashed because this month isn't over. */
export function RevenueLine({ months }: { months: Month[] }) {
  const clip = useId();
  const scale = scaleFor(Math.max(...months.map(({ revenue }) => revenue)));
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
      <Tooltip
        {...FIGURE_PLACE}
        content={
          <MonthFigure months={months} drawn="revenue" show={({ revenue }) => money(revenue)} />
        }
        cursor={false}
      />
      <MonthsSoFar id={clip} count={months.length} />
      <Area {...line} stroke="none" fill="var(--color-green-wash)" fillOpacity={1} />
      <Line {...line} style={{ clipPath: `url(#${clip}-past)` }} />
      <Line {...line} style={{ clipPath: `url(#${clip}-now)` }} strokeDasharray="2 6" />
      <Line
        {...line}
        stroke="none"
        dot={<Marks months={months} />}
        activeDot={<PointedAt months={months} />}
      />
    </ComposedChart>
  );
}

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

type MarkProps = { cx?: number; cy?: number; index?: number; months: Month[] };

/** A month's point. This month's is open, because it isn't over. */
function Point({ cx, cy, index, months }: MarkProps) {
  const isNow = index === months.length - 1;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={POINT_RADIUS}
      fill={isNow ? BEHIND : COLOR}
      stroke={isNow ? COLOR : BEHIND}
      strokeWidth={2}
    />
  );
}

/** The month that's pointed at, with a line down to its name */
function PointedAt(props: MarkProps) {
  const plot = usePlotArea();
  const { cx, cy } = props;
  return (
    <g>
      {plot && <line x1={cx} x2={cx} y1={cy} y2={plot.y + plot.height} className="stroke-guide" />}
      <Point {...props} />
    </g>
  );
}

/** The best month, with its figure, and this month */
function Marks(props: MarkProps) {
  const { cx, cy, index, months } = props;
  const best = months.reduce((b, { revenue }, i) => (revenue > months[b].revenue ? i : b), 0);
  if (index !== best && index !== months.length - 1) return null;
  return (
    <g>
      <Point {...props} />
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

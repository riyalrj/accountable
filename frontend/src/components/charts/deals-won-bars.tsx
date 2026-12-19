import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from "recharts";

import {
  CHART_SIZE,
  CHART_TEXT,
  FIGURE_PLACE,
  type Month,
  MonthFigure,
  MonthTick,
} from "@/components/charts/months";
import { plural } from "@/lib/format";

/** Deals won by month. Every bar has its count on top, so it needs no scale at the side. */
export function DealsWonBars({ months }: { months: Month[] }) {
  return (
    <BarChart
      responsive
      data={months}
      style={CHART_SIZE}
      margin={{ top: 22, right: 0, bottom: 0, left: 0 }}
      barCategoryGap={2.5}
      aria-label="Deals won in each of the last 12 months. Use the arrow keys for each month's figure."
    >
      <XAxis
        dataKey="month"
        height={26}
        interval={0}
        axisLine={false}
        tickLine={false}
        tick={<MonthTick now={months.at(-1)!.month} />}
      />
      <YAxis hide domain={[0, "dataMax"]} />
      <Tooltip
        {...FIGURE_PLACE}
        content={
          <MonthFigure
            months={months}
            drawn="deals"
            show={({ deals }) => `${plural(deals, "deal")} won`}
          />
        }
        cursor={false}
      />
      <Bar
        dataKey="deals"
        fill="var(--color-ink)"
        activeBar={{ fill: "var(--color-cerulean-ink)" }}
        radius={[5, 5, 0, 0]}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="deals"
          position="top"
          offset={7}
          fill="var(--color-ink)"
          style={{ ...CHART_TEXT, fontSize: 13, fontWeight: 600 }}
        />
      </Bar>
    </BarChart>
  );
}

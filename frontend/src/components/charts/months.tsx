/** What the two charts by month share. */

import { type TooltipContentProps, usePlotArea, useYAxisScale } from "recharts";

import { FigureCard } from "@/components/ui/tooltip";
import { monthName } from "@/lib/dates";
import type { Dashboard } from "@/lib/types";

export type Month = Dashboard["months"][number];

export const CHART_SIZE = { width: "100%", height: 200 };
export const POINT_RADIUS = 5;
export const CHART_TEXT = { fontFamily: "var(--font-mono)", letterSpacing: "-0.02em" };

/** Round steps in whole dollars for the scale beside a chart, from 0 to at least the largest value */
export function scaleFor(largest: number): number[] {
  const top = Math.max(largest, 1);
  const size = 10 ** Math.floor(Math.log10(top));
  const step = [0.25, 0.5, 1, 2, 2.5, 5]
    .map((part) => part * size)
    .find((s) => Number.isInteger(s) && top / s <= 4)!;
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, index) => index * step);
}

type MonthTickProps = {
  x?: number | string;
  y?: number | string;
  payload?: { value: string };
  now: string;
};

/** Less than this for each month, and three letters would run into the next three. */
const ROOM_FOR_NAME = 24;

/** "Nov", or "N" on a narrow chart, with the current month in bold */
export function MonthTick({ x, y, payload, now }: MonthTickProps) {
  const plot = usePlotArea();
  const letters = plot && plot.width / 12 < ROOM_FOR_NAME ? 1 : 3;
  const isNow = payload?.value === now;
  return (
    <text
      x={x}
      y={Number(y) + 12}
      textAnchor="middle"
      className={isNow ? "fill-ink font-semibold" : "fill-quiet"}
      style={{ ...CHART_TEXT, fontSize: 12 }}
    >
      {payload && monthName(payload.value).slice(0, letters)}
    </text>
  );
}

/** Keeps the library from placing the figure beside the pointer, where it hides other months. */
export const FIGURE_PLACE = { position: { x: 0, y: 0 }, isAnimationActive: false } as const;

/** The library adds its own props to these when it draws the figure. */
type MonthFigureProps = Partial<TooltipContentProps> & {
  months: Month[];
  drawn: "revenue" | "deals";
  show: (month: Month) => string;
};

/**
 * The exact figure for the month that's pointed at, or reached with the arrow keys. It's just above
 * the month's point or bar.
 */
export function MonthFigure({ months, drawn, show, active, label, coordinate }: MonthFigureProps) {
  const heightOf = useYAxisScale();
  const month = active && months.find(({ month }) => month === label);
  if (!month) return null;
  const soFar = month === months.at(-1) ? " so far" : "";
  const top = (heightOf?.(month[drawn]) ?? 0) - (drawn === "revenue" ? POINT_RADIUS : 0);
  return (
    <div
      role="status"
      className="absolute -translate-x-1/2 -translate-y-full"
      style={{ left: coordinate?.x, top: top - 10 }}
    >
      <FigureCard title={`${monthName(month.month)}${soFar}`} value={show(month)} />
    </div>
  );
}

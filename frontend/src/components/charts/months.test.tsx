import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { DealsWonBars } from "@/components/charts/deals-won-bars";
import { RevenueLine } from "@/components/charts/revenue-line";
import type { Dashboard } from "@/lib/types";

const MONTHS: Dashboard["months"] = [
  { month: "2026-01", revenue: 8000, deals: 2 },
  { month: "2026-02", revenue: 0, deals: 0 },
  { month: "2026-03", revenue: 12000, deals: 3 },
  { month: "2026-04", revenue: 9500, deals: 5 },
  { month: "2026-05", revenue: 31250, deals: 6 },
  { month: "2026-06", revenue: 14000, deals: 7 },
  { month: "2026-07", revenue: 6000, deals: 8 },
  { month: "2026-08", revenue: 11000, deals: 9 },
  { month: "2026-09", revenue: 7000, deals: 10 },
  { month: "2026-10", revenue: 13000, deals: 11 },
  { month: "2026-11", revenue: 10000, deals: 12 },
  { month: "2026-12", revenue: 4000, deals: 1 },
];

const CHARTS = [
  ["revenue", RevenueLine],
  ["deals won", DealsWonBars],
] as const;

beforeEach(() => setWidth(500));

/** jsdom gives everything a size of nothing, and there's no drawing a chart in that. */
function setWidth(width: number) {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
}

const chart = () => screen.getByLabelText(/won in each of the last 12 months/);

/** What's written on the chart, such as the months' names */
const written = (words: RegExp) =>
  within(chart())
    .getAllByText(words)
    .map((text) => text.textContent);

test.each(CHARTS)("the months are named below the %s chart", (_, Chart) => {
  render(<Chart months={MONTHS} />);
  expect(written(/^[A-Z]/).join(" ")).toBe("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec");
});

test.each(CHARTS)("a narrow %s chart has room only for their initials", (_, Chart) => {
  setWidth(250);
  render(<Chart months={MONTHS} />);
  expect(written(/^[A-Z]/).join(" ")).toBe("J F M A M J J A S O N D");
});

test.each([
  ["revenue", RevenueLine, "January$8,000", "February$0", "December so far$4,000"],
  [
    "deals won",
    DealsWonBars,
    "January2 deals won",
    "February0 deals won",
    "December so far1 deal won",
  ],
] as const)("the arrow keys give each month's exact %s", async (_, Chart, first, next, last) => {
  const user = userEvent.setup();
  render(<Chart months={MONTHS} />);
  await user.tab();
  expect(await screen.findByRole("status")).toHaveTextContent(first);
  await user.keyboard("{ArrowRight}");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(next));
  // Once more than there are months left
  await user.keyboard("{ArrowRight>11/}");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(last));
});

test.each([
  ["revenue", RevenueLine, "May$31,250"],
  ["deals won", DealsWonBars, "May6 deals won"],
] as const)("pointing at a month gives its exact %s", async (_, Chart, figure) => {
  const user = userEvent.setup();
  render(<Chart months={MONTHS} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  const clientX = Number(within(chart()).getByText("May").getAttribute("x"));
  await user.pointer({ target: chart(), coords: { clientX, clientY: 100 } });
  expect(await screen.findByRole("status")).toHaveTextContent(figure);
  await user.unhover(chart());
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
});

test("only the best month's revenue is written out, beside a scale in short dollars", () => {
  render(<RevenueLine months={MONTHS} />);
  expect(written(/^\$/).sort()).toEqual(["$0", "$10K", "$20K", "$30K", "$31,250", "$40K"]);
});

test("each bar has its count on top", () => {
  render(<DealsWonBars months={MONTHS} />);
  expect(written(/^\d+$/).join(" ")).toBe("2 3 5 6 7 8 9 10 11 12 1");
});

test("a year whose only wins were worth nothing can be drawn", () => {
  render(<RevenueLine months={MONTHS.map((month) => ({ ...month, revenue: 0 }))} />);
  expect(written(/^\$/)).toContain("$1");
  expect(chart().innerHTML).not.toMatch(/NaN|Infinity/);
});

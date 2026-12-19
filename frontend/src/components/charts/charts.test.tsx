import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { Funnel } from "@/components/charts/funnel";
import { scaleFor } from "@/components/charts/months";
import { PipelineBlocks } from "@/components/charts/pipeline-blocks";
import type { Dashboard } from "@/lib/types";

const BLOCKS: Dashboard["stages"] = [
  { stage: "New", value: 100000, expected: 10000 },
  { stage: "Qualified", value: 200000, expected: 50000 },
  { stage: "Proposal", value: 400000, expected: 200000 },
  { stage: "Negotiation", value: 0, expected: 0 },
];

const STEPS: Dashboard["funnel"] = [
  { stage: "New", value: 800000 },
  { stage: "Qualified", value: 600000 },
  { stage: "Proposal", value: 400000 },
  { stage: "Negotiation", value: 200000 },
  { stage: "Won", value: 0 },
];

const part = (container: HTMLElement, stage: string) =>
  container.querySelector<HTMLElement>(`[data-stage="${stage}"]`)!;

test("a block is as wide as its stage's value, and filled as far as we expect to win", () => {
  const { container } = render(<PipelineBlocks stages={BLOCKS} />);
  const widths = BLOCKS.map(({ stage }) => Number(part(container, stage).style.flexGrow));
  const filled = screen.getAllByTestId("filled").map((element) => element.style.height);
  // An empty stage keeps the narrowest width, which the CSS sets.
  expect(widths).toEqual([100000, 200000, 400000, 1]);
  expect(filled).toEqual(["10%", "25%", "50%", "0%"]);
});

test("a block's value and expected revenue are written on it", () => {
  const { container } = render(<PipelineBlocks stages={BLOCKS} />);
  expect(part(container, "Qualified")).toHaveTextContent("Qualified$200,000$50,000");
  expect(part(container, "Negotiation")).toHaveTextContent("Negotiation$0$0");
});

test("a figure that doesn't fit in the filled part goes above it", () => {
  const { container } = render(<PipelineBlocks stages={BLOCKS} />);
  expect(within(part(container, "New")).getByText("$10,000").style.bottom).toBe("calc(10% + 4px)");
  expect(within(part(container, "Proposal")).getByText("$200,000").style.bottom).toBe("5px");
});

test("a funnel step is as tall as its value, with the figure written above", () => {
  const { container } = render(<Funnel steps={STEPS} />);
  const heights = screen.getAllByTestId("step").map((element) => parseFloat(element.style.height));
  // The last is nothing at all, which shows as a thin line.
  expect(heights).toEqual([168, 126, 84, 42, 2]);
  expect(part(container, "Qualified")).toHaveTextContent("Qualified$600,000");
  expect(part(container, "Won")).toHaveTextContent("Won$0");
});

test("blocks and steps can be drawn with nothing in them", () => {
  const { container } = render(
    <>
      <PipelineBlocks stages={BLOCKS.map((s) => ({ ...s, value: 0, expected: 0 }))} />
      <Funnel steps={STEPS.map((s) => ({ ...s, value: 0 }))} />
    </>,
  );
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  expect(screen.getAllByText("$0")).toHaveLength(13);
});

test("the exact figure shows on hover and from the keyboard", async () => {
  const user = userEvent.setup();
  render(<PipelineBlocks stages={BLOCKS} />);
  await user.tab();
  expect(screen.getByRole("button", { name: "New: $10,000 expected of $100,000" })).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("$10,000 expected of $100,000");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("tooltip")).toBeInTheDocument();

  await user.hover(screen.getByRole("button", { name: /^Proposal/ }));
  expect(
    await screen.findByText("$200,000 expected of $400,000", { selector: "strong" }),
  ).toBeVisible();
});

test.each([
  [96400, [0, 25000, 50000, 75000, 100000]],
  [100000, [0, 25000, 50000, 75000, 100000]],
  [120000, [0, 50000, 100000, 150000]],
  [9, [0, 5, 10]],
  [1, [0, 1]],
  [0, [0, 1]],
])("a chart that goes up to %i has round steps at the side", (largest, steps) => {
  expect(scaleFor(largest)).toEqual(steps);
});

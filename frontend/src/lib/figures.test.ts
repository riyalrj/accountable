import { expect, test } from "vitest";

import { total } from "@/lib/figures";
import cases from "../../../backend/tests/figures_cases.json";

test.each(cases)("the same as the backend: $name", ({ deals, total: expected }) => {
  expect(total(deals)).toEqual(expected);
});

test("won deals are expected in full, and lost ones not at all", () => {
  const values = [7600, 24000, 115500];
  const won = total(values.map((value) => ({ value, probability: 100 })));
  const lost = total(values.map((value) => ({ value, probability: 0 })));
  expect(won.expected).toBe(won.value);
  expect(lost).toEqual({ count: 3, value: 147100, expected: 0 });
});

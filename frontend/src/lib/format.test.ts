import { expect, test } from "vitest";

import { money, parseNumber, plural, shortMoney, showWebsite, tightMoney } from "@/lib/format";

test("money has its dollar sign and commas", () => {
  expect(money(0)).toBe("$0");
  expect(money(48000)).toBe("$48,000");
  expect(money(999_999_999)).toBe("$999,999,999");
});

test("money is shortened for the scale of a chart", () => {
  expect([0, 750, 25_000, 2_500, 1_000_000].map(shortMoney)).toEqual([
    "$0",
    "$750",
    "$25K",
    "$2.5K",
    "$1M",
  ]);
});

test("money is shortened where there's no room for millions", () => {
  expect([0, 48_000, 999_999, 1_000_000, 1_250_000, 999_999_999].map((n) => tightMoney(n))).toEqual([
    "$0",
    "$48,000",
    "$999,999",
    "$1M",
    "$1.25M",
    "$1B",
  ]);
  expect(tightMoney(9_286_325, 10_000_000)).toBe("$9,286,325");
  expect(tightMoney(13_286_325, 10_000_000)).toBe("$13.29M");
});

test("one deal, two deals", () => {
  expect(plural(0, "deal")).toBe("0 deals");
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(2, "deal")).toBe("2 deals");
  expect(plural(1200, "activity", "activities")).toBe("1,200 activities");
});

test("an amount can be typed with or without its sign and commas", () => {
  expect(["48000", "48,000", "$48,000", " 48 000 "].map(parseNumber)).toEqual(
    Array(4).fill(48000),
  );
});

test("anything that isn't a whole number is passed on as it was typed", () => {
  for (const typed of ["", "lots", "-5", "12.50", "1e3"]) expect(parseNumber(typed)).toBe(typed);
});

test("a website is shown without the parts nobody reads", () => {
  expect(showWebsite("https://www.harborfoods.example/")).toBe("harborfoods.example");
  expect(showWebsite("http://harborfoods.example/shop")).toBe("harborfoods.example/shop");
});

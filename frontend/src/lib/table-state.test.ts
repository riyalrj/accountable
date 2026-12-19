import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";

import {
  readTableState,
  type Sort,
  type TableState,
  useTableState,
  writeTableState,
} from "@/lib/table-state";

const COLUMNS = ["name", "value", "close"];
const BY_NAME: Sort = { column: "name", descending: false };
const NORMAL: TableState = { search: "", sort: BY_NAME, status: null, page: 1 };

const read = (address: string) => readTableState(new URLSearchParams(address), COLUMNS, BY_NAME);
const write = (state: Partial<TableState>) =>
  writeTableState({ ...NORMAL, ...state }, BY_NAME).toString();

test("the normal view needs nothing in the address", () => {
  expect(write({})).toBe("");
  expect(read("")).toEqual(NORMAL);
});

test.each<Partial<TableState>>([
  { search: "Harbor & Sons, 50% + more" },
  { search: " two  spaces " },
  { sort: { column: "value", descending: true } },
  { sort: { column: "name", descending: true } },
  { status: "qualified" },
  { page: 3 },
  { search: "a", sort: { column: "close", descending: false }, status: "lead", page: 2 },
])("goes into the address and comes back the same: %j", (state) => {
  expect(read(write(state))).toEqual({ ...NORMAL, ...state });
});

test("an address with nonsense in it gives the normal view", () => {
  for (const address of [
    "sort=nothing",
    "sort=-",
    "status=friend",
    "status=toString",
    "page=0",
    "page=-2",
    "page=1.5",
    "page=lots",
    "color=red",
  ]) {
    expect(read(address)).toEqual(NORMAL);
  }
});

function openTable(address: string) {
  let router!: ReturnType<typeof createMemoryRouter>;
  const wrapper = ({ children }: { children: ReactNode }) => {
    router ??= createMemoryRouter([{ path: "*", element: children }], {
      initialEntries: ["/before", address],
      initialIndex: 1,
    });
    return createElement(RouterProvider, { router });
  };
  const { result } = renderHook(() => useTableState(COLUMNS, BY_NAME), { wrapper });
  return {
    state: () => result.current[0],
    change: (changes: Partial<TableState>) => act(async () => result.current[1](changes)),
    go: (to: string | number) =>
      act(async () => (typeof to === "number" ? router.navigate(to) : router.navigate(to))),
    address: () => `${router.state.location.pathname}${router.state.location.search}`,
  };
}

test("a new search goes back to the first page, and the page can then be changed", async () => {
  const table = openTable("/deals?page=3");
  await table.change({ search: "a" });
  expect(table.address()).toBe("/deals?search=a");
  await table.change({ page: 2 });
  expect(table.state()).toEqual({ ...NORMAL, search: "a", page: 2 });
});

test("typing doesn't add to the history, so Back leaves the table", async () => {
  const table = openTable("/deals");
  for (const search of ["h", "ha", "har"]) await table.change({ search });
  expect(table.address()).toBe("/deals?search=har");
  await table.go(-1);
  expect(table.address()).toBe("/before");
});

test("the table follows the address when it changes some other way", async () => {
  const table = openTable("/deals?search=harbor");
  await table.go("/deals");
  expect(table.state()).toEqual(NORMAL);
});

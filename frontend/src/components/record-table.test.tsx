import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test, vi } from "vitest";

import { type Column, RecordTable } from "@/components/record-table";
import { showDay } from "@/lib/dates";
import { money } from "@/lib/format";
import type { TableState } from "@/lib/table-state";

type Row = { id: number; name: string; value: number; close: string | null; place: number };

const COLUMNS: Column<Row>[] = [
  { id: "name", title: "Name", width: "", value: (row) => row.name, cell: (row) => row.name },
  {
    id: "value",
    title: "Value",
    width: "",
    value: (row) => row.value,
    text: (row) => `${money(row.value)} ${row.value}`,
    cell: (row) => money(row.value),
  },
  {
    id: "close",
    title: "Close date",
    width: "",
    value: (row) => row.close,
    text: (row) => (row.close ? showDay(row.close) : ""),
    cell: (row) => row.close && showDay(row.close),
  },
  {
    id: "stage",
    title: "Stage",
    width: "",
    value: (row) => row.place,
    text: (row) => ["New", "Proposal", "Won"][row.place],
    cell: (row) => ["New", "Proposal", "Won"][row.place],
  },
];

const THIS_YEAR = new Date().getFullYear();
const ROWS: Row[] = [
  { id: 1, name: "banners", value: 9000, close: null, place: 2 },
  { id: 2, name: "Till 10", value: 48000, close: `${THIS_YEAR}-12-22`, place: 1 },
  { id: 3, name: "Archive", value: 115500, close: `${THIS_YEAR}-02-03`, place: 0 },
  { id: 4, name: "Till 9", value: 500, close: null, place: 1 },
];

const START: TableState = { search: "", sort: null, status: null, page: 1 };
const onEdit = vi.fn();
const onDelete = vi.fn();

function Table({ rows, state: first }: { rows: Row[]; state?: Partial<TableState> }) {
  const [state, setState] = useState({ ...START, ...first });
  return (
    <>
      <input
        aria-label="Search"
        value={state.search}
        onChange={(event) => setState({ ...state, search: event.target.value, page: 1 })}
      />
      <RecordTable
        noun="deal"
        rows={rows}
        columns={COLUMNS}
        state={state}
        onChange={(changes) => setState({ ...state, page: 1, ...changes })}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </>
  );
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

const sortBy = (title: string) => userEvent.click(screen.getByRole("button", { name: title }));

test("with nothing chosen, the rows stay in the order they came", () => {
  render(<Table rows={ROWS} />);
  expect(names()).toEqual(["banners", "Till 10", "Archive", "Till 9"]);
});

test.each([
  ["till", ["Till 10", "Till 9"]],
  ["  ARCH ", ["Archive"]],
  ["48,000", ["Till 10"]],
  ["48000", ["Till 10"]],
  ["Dec 22", ["Till 10"]],
  ["proposal", ["Till 10", "Till 9"]],
])(
  "searching for %s looks in every column, though the first row has blanks",
  async (text, found) => {
    render(<Table rows={ROWS} />);
    await userEvent.type(screen.getByRole("textbox"), text);
    expect(names()).toEqual(found);
  },
);

test("a blank is never found by searching for null", async () => {
  render(<Table rows={ROWS} />);
  await userEvent.type(screen.getByRole("textbox"), "nu");
  expect(screen.getByText('No deal matches "nu"')).toBeVisible();
});

test("names sort without minding capitals, and numbers in them count as numbers", async () => {
  render(<Table rows={ROWS} />);
  await sortBy("Name");
  expect(names()).toEqual(["Archive", "banners", "Till 9", "Till 10"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await sortBy("Name");
  expect(names()).toEqual(["Till 10", "Till 9", "banners", "Archive"]);
  await sortBy("Name");
  expect(names()[0]).toBe("Archive");
});

test("amounts sort by size, and stages by their place in the pipeline", async () => {
  render(<Table rows={ROWS} />);
  await sortBy("Value");
  expect(names()).toEqual(["Till 9", "banners", "Till 10", "Archive"]);
  await sortBy("Stage");
  expect(names()).toEqual(["Archive", "Till 10", "Till 9", "banners"]);
});

test("dates sort by date, and blanks stay last both ways", async () => {
  render(<Table rows={ROWS} />);
  await sortBy("Close date");
  expect(names()).toEqual(["Archive", "Till 10", "banners", "Till 9"]);
  await sortBy("Close date");
  expect(names()).toEqual(["Till 10", "Archive", "banners", "Till 9"]);
});

test("50 rows to a page, and a page that's gone shows the last one", async () => {
  const rows = Array.from({ length: 120 }, (_, i) => ({
    ...ROWS[0],
    id: i + 1,
    name: `Deal ${i + 1}`,
  }));
  render(<Table rows={rows} state={{ page: 9 }} />);
  expect(names()).toHaveLength(20);
  expect(screen.getByText("101 to 120")).toBeVisible();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(names()).toHaveLength(50);
  expect(names()[0]).toBe("Deal 51");
  await userEvent.type(screen.getByRole("textbox"), "Deal 11");
  expect(names()).toHaveLength(11);
  expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
});

test("a search that finds nothing can be cleared", async () => {
  render(<Table rows={ROWS} state={{ search: "zebra" }} />);
  expect(screen.getByRole("heading", { name: 'No deal matches "zebra"' })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(names()).toHaveLength(4);
});

test("each row can be edited and deleted", async () => {
  render(<Table rows={ROWS} />);
  await userEvent.click(screen.getByRole("button", { name: "Edit Archive" }));
  expect(onEdit).toHaveBeenCalledExactlyOnceWith(ROWS[2]);
  await userEvent.click(screen.getByRole("button", { name: "Delete Till 9" }));
  expect(onDelete).toHaveBeenCalledExactlyOnceWith(ROWS[3]);
});

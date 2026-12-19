import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  type SortFn,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useMemo } from "react";

import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import type { TableState } from "@/lib/table-state";

export const ROWS_PER_PAGE = 50;

export type Column<Row> = {
  id: string;
  title: string;
  /** How wide it is, such as w-[20%] */
  width: string;
  /** What to sort by. Nothing goes last, whichever way it's sorted. */
  value: (row: Row) => string | number | null;
  /** What the search looks in, if it isn't the value. It should match what the cell shows. */
  text?: (row: Row) => string;
  cell: (row: Row) => ReactNode;
  alignRight?: boolean;
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

const inOrder = new Intl.Collator("en", { sensitivity: "base", numeric: true });

const byValue: SortFn<typeof features, { id: number }> = (a, b, column) => {
  const [first, second] = [a.getValue(column), b.getValue(column)];
  return typeof first === "number" && typeof second === "number"
    ? first - second
    : inOrder.compare(String(first), String(second));
};

/** Looks for a word in one cell. It remembers what each cell says, because formatting every date and
 * amount again for each letter typed would be slow. */
function searchIn<Row extends object>(columns: Column<Row>[]) {
  const cells = new Map(
    columns.map((column) => [column.id, { column, said: new WeakMap<Row, string>() }]),
  );
  return (row: { original: Row }, id: string, word: string) => {
    const { column, said } = cells.get(id)!;
    let text = said.get(row.original);
    if (text === undefined) {
      text = (
        column.text?.(row.original) ?? String(column.value(row.original) ?? "")
      ).toLowerCase();
      said.set(row.original, text);
    }
    return text.includes(word);
  };
}

type RecordTableProps<Row> = {
  /** What the rows are, for the count and the labels: "deal" */
  noun: string;
  rows: Row[];
  columns: Column<Row>[];
  state: TableState;
  onChange: (changes: Partial<TableState>) => void;
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
};

export function RecordTable<Row extends { id: number; name: string }>({
  noun,
  rows,
  columns,
  state,
  onChange,
  onEdit,
  onDelete,
}: RecordTableProps<Row>) {
  const definitions = useMemo(
    () =>
      columns.map(({ id, value }) => ({
        id,
        // Blanks have to be undefined for the table to put them last.
        accessorFn: (row: Row) => value(row) ?? undefined,
        sortFn: byValue as never,
        sortUndefined: "last" as const,
        sortDescFirst: false,
      })),
    [columns],
  );
  const matches = useMemo(() => searchIn(columns), [columns]);

  const table = useTable({
    features,
    columns: definitions,
    data: rows,
    getRowId: (row) => String(row.id),
    globalFilterFn: matches as never,
    // Otherwise the table decides from the first row, and a blank there leaves the column out.
    getColumnCanGlobalFilter: () => true,
    enableSortingRemoval: false,
    state: {
      globalFilter: state.search.trim().toLowerCase() || undefined,
      sorting: state.sort ? [{ id: state.sort.column, desc: state.sort.descending }] : [],
    },
  });

  const found = table.getFilteredRowModel().rows.length;
  const lastPage = Math.max(Math.ceil(found / ROWS_PER_PAGE), 1);
  // The address can name a page that's gone, after a delete for example.
  const page = Math.min(state.page, lastPage);
  const sorted = table.getSortedRowModel().rows;
  const shown = sorted.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  const sortBy = (column: string) => {
    const again = state.sort?.column === column && !state.sort.descending;
    onChange({ sort: { column, descending: again } });
  };

  return (
    <div className="rounded-panel bg-panel px-4 pt-3 pb-4">
      <table className="w-full table-fixed">
        <thead>
          <tr>
            {columns.map(({ id, title, width, alignRight }) => {
              const direction =
                state.sort?.column !== id
                  ? undefined
                  : state.sort.descending
                    ? "descending"
                    : "ascending";
              const Arrow = direction === "descending" ? ArrowDownIcon : ArrowUpIcon;
              return (
                <th
                  key={id}
                  aria-sort={direction}
                  className={cn("p-0 text-left font-normal", width)}
                >
                  <button
                    type="button"
                    onClick={() => sortBy(id)}
                    className={cn(
                      "flex h-10 w-full items-center gap-1 rounded-control px-3 text-sm hover:text-ink",
                      direction ? "font-semibold text-ink" : "text-quiet",
                      alignRight && "flex-row-reverse",
                    )}
                  >
                    {title}
                    {direction && <Arrow className="size-3.5 shrink-0" />}
                  </button>
                </th>
              );
            })}
            <th className="w-[92px] p-0">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ original: row }) => (
            <tr key={row.id} className="group">
              {columns.map(({ id, cell, alignRight }) => (
                <td
                  key={id}
                  className={cn(
                    "h-12 truncate px-3 transition-colors group-hover:bg-page first:rounded-l-control",
                    alignRight && "text-right",
                  )}
                >
                  {cell(row)}
                </td>
              ))}
              <td className="rounded-r-control px-2 text-right transition-colors group-hover:bg-page">
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:bg-panel"
                  aria-label={`Edit ${row.name}`}
                  title="Edit"
                  onClick={() => onEdit(row)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:bg-panel hover:text-alert"
                  aria-label={`Delete ${row.name}`}
                  title="Delete"
                  onClick={() => onDelete(row)}
                >
                  <Trash2Icon />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {found === 0 && (
        <div className="grid justify-items-center gap-1 px-3 py-14 text-center">
          <h2 className="text-lg">
            {state.search
              ? `No ${noun} matches "${state.search.trim()}"`
              : `No ${noun} has this status`}
          </h2>
          <p className="text-quiet">
            {state.search
              ? "Try fewer letters, or a different word."
              : "Choose another status to see more."}
          </p>
          <Button
            variant="soft"
            className="mt-3"
            onClick={() => onChange(state.search ? { search: "" } : { status: null })}
          >
            {state.search ? "Clear the search" : `Show every ${noun}`}
          </Button>
        </div>
      )}
      {found > ROWS_PER_PAGE && (
        <div className="flex items-center justify-between gap-4 px-3 pt-3">
          <p className="text-[14px] text-quiet">
            <span className="num">
              {(page - 1) * ROWS_PER_PAGE + 1} to {Math.min(page * ROWS_PER_PAGE, found)}
            </span>{" "}
            of {plural(found, noun)}
          </p>
          <nav aria-label="Pages" className="flex gap-2">
            <Button
              variant="soft"
              size="small"
              disabled={page === 1}
              onClick={() => onChange({ page: page - 1 })}
            >
              Previous
            </Button>
            <Button
              variant="soft"
              size="small"
              disabled={page === lastPage}
              onClick={() => onChange({ page: page + 1 })}
            >
              Next
            </Button>
          </nav>
        </div>
      )}
    </div>
  );
}

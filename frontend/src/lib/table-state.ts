/** A table's search, sort, filter and page, kept in the web address so Back returns to the same view. */

import { useCallback, useState } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router";

import { STATUS_NAMES } from "@/lib/format";
import type { Status } from "@/lib/types";

export type Sort = { column: string; descending: boolean };
export type TableState = { search: string; sort: Sort | null; status: Status | null; page: number };

/** Reads ?search=harbor&sort=-value&status=lead&page=2. Anything that makes no sense is ignored. */
export function readTableState(
  params: URLSearchParams,
  columns: string[],
  firstSort: Sort | null,
): TableState {
  const sort = params.get("sort") ?? "";
  const column = sort.replace(/^-/, "");
  const status = params.get("status") ?? "";
  const page = Number(params.get("page"));
  return {
    search: params.get("search") ?? "",
    sort: columns.includes(column) ? { column, descending: sort.startsWith("-") } : firstSort,
    status: Object.hasOwn(STATUS_NAMES, status) ? (status as Status) : null,
    page: Number.isSafeInteger(page) && page > 1 ? page : 1,
  };
}

export function writeTableState(state: TableState, firstSort: Sort | null): URLSearchParams {
  const params = new URLSearchParams();
  if (state.search) params.set("search", state.search);
  const { sort } = state;
  const isFirstSort =
    sort?.column === firstSort?.column && sort?.descending === firstSort?.descending;
  if (sort && !isFirstSort) params.set("sort", `${sort.descending ? "-" : ""}${sort.column}`);
  if (state.status) params.set("status", state.status);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

/**
 * The state is kept here as well as in the address, because the address changes a moment later and
 * typing has to show at once. `columns` and `firstSort` must be the same ones each time.
 */
export function useTableState(columns: string[], firstSort: Sort | null) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [state, setState] = useState(() => readTableState(params, columns, firstSort));
  const [lastKey, setLastKey] = useState(location.key);

  // Changes made here replace the address. Any other kind of navigation, such as Back or a click on
  // the section's name, came from somewhere else, so the table follows it.
  if (location.key !== lastKey) {
    setLastKey(location.key);
    if (navigationType !== "REPLACE") setState(readTableState(params, columns, firstSort));
  }

  const change = useCallback(
    (changes: Partial<TableState>) => {
      // A different search, sort or filter starts again from the first page.
      const next = { ...state, page: 1, ...changes };
      setState(next);
      setParams(writeTableState(next, firstSort), { replace: true });
    },
    [state, setParams, firstSort],
  );

  return [state, change] as const;
}

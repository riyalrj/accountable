/** What a screen shows while its data loads, when it can't be loaded, and when there isn't any. */

import type { UseQueryResult } from "@tanstack/react-query";
import { RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { isMissing } from "@/lib/api";
import { NotFoundPage } from "@/pages/not-found";

type LoadedProps<T> = { query: UseQueryResult<T>; children: (data: T) => ReactNode };

/** Shows `children` once the data is there. */
export function Loaded<T>({ query, children }: LoadedProps<T>) {
  if (isMissing(query.error)) {
    return <NotFoundPage title="This record doesn't exist">{query.error!.message}</NotFoundPage>;
  }
  if (query.data !== undefined) {
    return (
      <>
        {query.isError && <LoadingFailed query={query} />}
        {children(query.data)}
      </>
    );
  }
  return query.isError ? <LoadingFailed query={query} /> : <Loading />;
}

function Loading() {
  // It only appears if the wait is long enough to notice.
  return (
    <p role="status" className="animate-late rounded-panel bg-panel p-9 text-quiet">
      Loading
    </p>
  );
}

function LoadingFailed({ query }: { query: UseQueryResult<unknown> }) {
  return (
    <div role="alert" className="mb-5 flex items-center gap-6 rounded-panel bg-panel px-9 py-7">
      <div className="mr-auto">
        <h2 className="text-lg">This couldn't be loaded</h2>
        <p className="mt-1 max-w-[70ch] text-quiet">{query.error?.message}</p>
      </div>
      <Button variant="soft" disabled={query.isFetching} onClick={() => void query.refetch()}>
        <RotateCwIcon />
        Try again
      </Button>
    </div>
  );
}

type EmptyProps = { title: string; children: ReactNode; action?: ReactNode };

/** A whole screen with no records yet: what will appear here, and how to add the first one. */
export function EmptyScreen({ title, children, action }: EmptyProps) {
  return (
    <Panel className="grid justify-items-center gap-1 px-9 py-20 text-center">
      <h2 className="text-xl">{title}</h2>
      <p className="max-w-[52ch] text-quiet">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </Panel>
  );
}

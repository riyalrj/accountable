import type { ReactNode } from "react";

/** Names the browser's tab, so tabs, bookmarks and the Back menu can be told apart. */
export function PageTitle({ children }: { children: string }) {
  return <title>{`${children} - Accountable`}</title>;
}

type PageHeadingProps = { title: string; count?: number; children?: ReactNode };

/** The name of the screen, with its buttons on the right. It also names the browser's tab. */
export function PageHeading({ title, count, children }: PageHeadingProps) {
  return (
    <div className="mt-2 mb-5 flex min-h-10 items-center gap-3">
      <PageTitle>{title}</PageTitle>
      <h1 className="min-w-0 text-4xl break-words">{title}</h1>
      {count !== undefined && (
        <span className="num self-end pb-1 text-xl text-quiet">
          {count.toLocaleString("en-US")}
        </span>
      )}
      {children}
    </div>
  );
}

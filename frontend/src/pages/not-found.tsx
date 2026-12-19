import { Link } from "react-router";

import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";

type NotFoundPageProps = { title?: string; children?: string };

export function NotFoundPage({
  title = "This page doesn't exist",
  children = "The address may be mistyped, or the record may have been deleted.",
}: NotFoundPageProps) {
  return (
    <div className="grid justify-items-start gap-2 rounded-panel bg-panel p-9">
      <PageTitle>Not found</PageTitle>
      <h1 className="text-4xl">{title}</h1>
      <p className="text-quiet">{children}</p>
      <Button asChild variant="main" className="mt-4">
        <Link to="/">Go to the dashboard</Link>
      </Button>
    </div>
  );
}

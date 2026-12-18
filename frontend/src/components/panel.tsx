import { cn } from "cn";
import type { ComponentProps } from "react";

/** A white rounded panel. Space separates it from the rest, so it has no outline. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-panel bg-white px-7 py-[26px]", className)} {...props} />;
}

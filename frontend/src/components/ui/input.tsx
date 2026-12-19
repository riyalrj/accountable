import { cn } from "cn";
import type { ComponentProps } from "react";

/** The look shared by everything you can type in or choose from. */
export const controlStyle =
  "w-full min-w-0 rounded-control bg-page px-3 text-ink transition-colors placeholder:text-quiet hover:bg-field-hover disabled:cursor-not-allowed disabled:text-quiet disabled:hover:bg-page aria-invalid:bg-alert-wash";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlStyle, "h-10", className)} {...props} />;
}

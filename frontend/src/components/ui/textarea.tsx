import { cn } from "cn";
import type { ComponentProps } from "react";

import { controlStyle } from "@/components/ui/input";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(controlStyle, "min-h-24 resize-y py-2", className)} {...props} />;
}

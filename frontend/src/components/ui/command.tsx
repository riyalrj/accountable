import { Command as CommandPrimitive } from "cmdk";
import { cn } from "cn";
import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";

export const Command = CommandPrimitive;

export function CommandInput(props: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <CommandPrimitive.Input asChild {...props}>
      <Input />
    </CommandPrimitive.Input>
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn("mt-1.5 max-h-60 overflow-y-auto", className)}
      {...props}
    />
  );
}

export function CommandEmpty(props: ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="px-3 py-2 text-quiet" {...props} />;
}

export function CommandItem({ className, ...props }: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        "flex items-center justify-between gap-2 rounded-[8px] px-3 py-2 data-[selected=true]:bg-page",
        className,
      )}
      {...props}
    />
  );
}

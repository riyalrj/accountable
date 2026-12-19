import { cn } from "cn";
import { Popover as PopoverPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

/** The look shared by every list that opens over the page. */
export const popupStyle = "z-50 animate-appear rounded-card bg-floating p-1.5 shadow-float";

export function PopoverContent({
  className,
  sideOffset = 6,
  align = "start",
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(popupStyle, "outline-none", className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

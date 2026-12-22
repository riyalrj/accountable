import { cn } from "cn";
import { Popover as PopoverPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
/** What the list lines up with, when nothing is clicked to open it */
export const PopoverAnchor = PopoverPrimitive.Anchor;

/** The look shared by every list that opens over the page. */
export const popupStyle = "z-50 animate-appear rounded-card bg-floating p-1.5 shadow-float";

type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Content> & {
  /**
   * Keeps it in the page just after what it belongs to, in the same named area, rather than at the
   * end of the page. For a list that isn't a dialog.
   */
  inPlace?: boolean;
};

export function PopoverContent({
  className,
  sideOffset = 6,
  align = "start",
  inPlace = false,
  ...props
}: PopoverContentProps) {
  const content = (
    <PopoverPrimitive.Content
      align={align}
      sideOffset={sideOffset}
      className={cn(popupStyle, "outline-none", className)}
      {...props}
    />
  );
  return inPlace ? content : <PopoverPrimitive.Portal>{content}</PopoverPrimitive.Portal>;
}

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

import { popupStyle } from "@/components/ui/popover";

/** A menu that leaves the page free to scroll, so the screen doesn't move when it opens */
export function Menu(props: ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root modal={false} {...props} />;
}

export const MenuTrigger = MenuPrimitive.Trigger;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;

/** It stays in the page just after its button, in the same named area. */
export function MenuContent({
  className,
  sideOffset = 6,
  align = "end",
  ...props
}: ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Content
      align={align}
      sideOffset={sideOffset}
      className={cn(popupStyle, "min-w-56 outline-none", className)}
      {...props}
    />
  );
}

const itemStyle =
  "flex items-center gap-2 rounded-[8px] px-3 py-2 outline-none select-none [&_svg]:size-4 [&_svg]:shrink-0";

export function MenuItem({ className, ...props }: ComponentProps<typeof MenuPrimitive.Item>) {
  return (
    <MenuPrimitive.Item
      className={cn(itemStyle, "data-highlighted:bg-page", className)}
      {...props}
    />
  );
}

/**
 * One of a choice of one. The one chosen is in the chosen colors, with a tick. When it's also the
 * one the keyboard or the pointer is on, it has the focus ring, because the page color would hide it.
 */
export function MenuRadioItem({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        itemStyle,
        "justify-between outline-offset-2 outline-cerulean-ink",
        "data-[state=unchecked]:data-highlighted:bg-page",
        "data-[state=checked]:bg-chosen data-[state=checked]:text-on-chosen",
        "data-[state=checked]:data-highlighted:outline-2 data-[state=checked]:data-highlighted:outline-solid",
        className,
      )}
      {...props}
    >
      {children}
      <MenuPrimitive.ItemIndicator>
        <CheckIcon />
      </MenuPrimitive.ItemIndicator>
    </MenuPrimitive.RadioItem>
  );
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof MenuPrimitive.Label>) {
  return (
    <MenuPrimitive.Label
      className={cn("truncate px-3 pt-2 pb-1 font-semibold", className)}
      {...props}
    />
  );
}

/** A gap between groups, which screen readers know as a separator */
export function MenuSeparator(props: ComponentProps<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator className="my-1" {...props} />;
}

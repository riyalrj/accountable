import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Sea Green is for a screen's main action only.
        main: "bg-green text-ink hover:bg-[#05c291]",
        quiet: "bg-white text-ink hover:bg-mist",
        // The quiet style for use on a white panel
        soft: "bg-page text-ink hover:bg-mist",
        ghost: "font-medium text-quiet hover:bg-page hover:text-ink",
        delete: "bg-alert text-white hover:bg-[#a81f41]",
      },
      size: {
        default: "h-10 px-4",
        small: "h-8 px-3 text-sm",
        icon: "size-8",
      },
    },
    defaultVariants: { variant: "quiet", size: "default" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      // A button inside a form only submits it when it says so.
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

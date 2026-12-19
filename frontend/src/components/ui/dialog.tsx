import { cn } from "cn";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

export const Dialog = DialogPrimitive.Root;

export const overlayStyle = "fixed inset-0 z-40 animate-appear bg-overlay";
export const floatingPanelStyle =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100vh-48px)] w-full -translate-x-1/2 -translate-y-1/2 animate-appear overflow-y-auto rounded-panel bg-floating p-7 shadow-dialog outline-none";

export function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={overlayStyle} />
      <DialogPrimitive.Content
        className={cn(floatingPanelStyle, "max-w-[560px]", className)}
        // No separate description: the title and the labels say what the form is for.
        aria-describedby={undefined}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="Close"
          className="absolute top-6 right-6 grid size-8 place-items-center rounded-control text-quiet transition-colors hover:bg-page hover:text-ink"
        >
          <XIcon className="size-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("pr-10 text-xl", className)} {...props} />;
}

import { cn } from "cn";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ReactNode } from "react";

type FigureProps = {
  /** What it's a figure of, such as a month or a stage */
  title: string;
  value: string;
};

/** The look of a figure shown on hover, here and in the charts */
export function FigureCard({ title, value }: FigureProps) {
  return (
    <div className="rounded-[8px] bg-message px-[11px] py-[7px] text-sm whitespace-nowrap text-on-message ring-2 ring-figure-edge">
      {title}
      <strong className="num block text-[14px] leading-[1.32] font-semibold">{value}</strong>
    </div>
  );
}

type WithFigureProps = FigureProps & {
  /** How far above it the figure goes, to leave room for anything written there */
  above?: number;
  className?: string;
  children: ReactNode;
};

/**
 * A part of a drawing that gives its exact figure on hover and on keyboard focus. It's drawn inside
 * a button, so it can only hold spans.
 */
export function WithFigure({ title, value, above = 10, className, children }: WithFigureProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={0}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger
          type="button"
          aria-label={`${title}: ${value}`}
          className={cn("block w-full cursor-auto rounded-[6px] text-left", className)}
          // Otherwise pressing Enter hides the figure.
          onClick={(event) => event.preventDefault()}
        >
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content sideOffset={above} className="z-50">
            <FigureCard title={title} value={value} />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

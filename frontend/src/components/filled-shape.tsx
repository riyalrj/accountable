import { cn } from "cn";

import type { StageName } from "@/lib/types";

type FilledShapeProps = { stage: StageName; percent: number; className?: string };

/** The app's one visual idea: a shape in the stage's color, filled as far as the chance of winning.
 * The figure is always written beside it, so it's hidden from screen readers. */
export function FilledShape({ stage, percent, className }: FilledShapeProps) {
  return (
    <span
      aria-hidden
      data-stage={stage}
      className={cn(
        "relative block shrink-0 overflow-hidden bg-[color-mix(in_srgb,var(--c)_32%,white)] data-[stage=Lost]:bg-(--c)",
        className,
      )}
    >
      <span
        className="absolute inset-x-0 bottom-0 bg-(--c) transition-[height] duration-200"
        style={{ height: `${percent}%` }}
      />
    </span>
  );
}

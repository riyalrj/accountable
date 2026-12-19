import { cn } from "cn";

import { WithFigure } from "@/components/ui/tooltip";
import { money } from "@/lib/format";
import type { Dashboard } from "@/lib/types";

/** Below this, the filled part is too shallow to hold its figure, which goes above it instead. */
const ROOM_FOR_FIGURE = 12;

/**
 * A block for each open stage. Its width is the stage's value, down to a size that can still be
 * read, and it's filled as far as the part we expect to win.
 */
export function PipelineBlocks({ stages }: { stages: Dashboard["stages"] }) {
  return (
    <div className="flex gap-2">
      {stages.map(({ stage, value, expected }) => {
        const filled = value ? (expected / value) * 100 : 0;
        const fits = filled >= ROOM_FOR_FIGURE;
        return (
          <div
            key={stage}
            data-stage={stage}
            className="min-w-[150px]"
            style={{ flex: `${value || 1} 1 0` }}
          >
            <h3 className="text-[16px]">{stage}</h3>
            <p className="num text-xl font-semibold tracking-[-0.05em]">{money(value)}</p>
            <WithFigure
              title={stage}
              value={`${money(expected)} expected of ${money(value)}`}
              // Clear of the stage's name and value
              above={68}
              className="relative mt-2.5 h-[250px] overflow-hidden rounded-[14px] bg-(--tint)"
            >
              <span
                data-testid="filled"
                className="absolute inset-x-0 bottom-0 bg-(--c)"
                style={{ height: `${filled}%` }}
              />
              <span
                className={cn(
                  "num absolute left-4 text-xl font-bold tracking-[-0.05em]",
                  // Midnight is too dark to read on Cerulean.
                  fits && (stage === "Negotiation" ? "text-white" : "text-midnight"),
                )}
                style={{ bottom: fits ? 5 : `calc(${filled}% + 4px)` }}
              >
                {money(expected)}
              </span>
            </WithFigure>
          </div>
        );
      })}
    </div>
  );
}

import { Draggable } from "@hello-pangea/dnd";
import { cn } from "cn";
import { memo } from "react";
import { Link } from "react-router";

import { CloseDate } from "@/components/badges";
import { FilledShape } from "@/components/filled-shape";
import { money, tightMoney } from "@/lib/format";
import type { Deal } from "@/lib/types";

/** The whole card is a link to the deal, and also what you drag. */
export const BoardCard = memo(function BoardCard({ deal, index }: { deal: Deal; index: number }) {
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {({ innerRef, draggableProps, dragHandleProps }, { isDragging, isDropAnimating }) => (
        <Link
          ref={innerRef}
          to={`/deals/${deal.id}`}
          {...draggableProps}
          {...dragHandleProps}
          // The library calls it a button, but it's a link: a click or Enter opens the deal.
          role={undefined}
          style={{
            ...draggableProps.style,
            // The drop is reported after its landing animation, so this makes the totals change at
            // once. It can't be 0, or the library never hears that the animation has ended.
            ...(isDropAnimating && { transitionDuration: "0.001s" }),
          }}
          className={cn(
            "mb-[9px] block cursor-grab rounded-card bg-panel p-3",
            isDragging && "bg-floating shadow-float",
          )}
        >
          <Face deal={deal} />
        </Link>
      )}
    </Draggable>
  );
});

/** A move changes the place of most cards in a column, and the place isn't shown on them. */
const looksTheSame = ({ deal: before }: { deal: Deal }, { deal: after }: { deal: Deal }) =>
  (Object.keys(after) as (keyof Deal)[]).every(
    (key) => key === "position" || before[key] === after[key],
  );

/**
 * What's on a card. The browser skips the contents of cards that are out of sight, which makes a
 * drop quicker when there are hundreds. That only works because every card has the same height.
 */
const Face = memo(function Face({ deal }: { deal: Deal }) {
  return (
    <div className="h-[90.2px] [content-visibility:auto]">
      <h3 className="truncate text-base leading-[1.25]">{deal.name}</h3>
      <p className="mt-px min-h-[1.45em] truncate text-sm text-quiet">{deal.organization_name}</p>
      <div className="mt-[11px] flex items-center gap-2">
        <FilledShape
          stage={deal.stage}
          percent={deal.probability}
          className="h-[38px] w-9 rounded-[8px]"
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center justify-between gap-1">
            <span className="num font-semibold" title={money(deal.value)}>
              {tightMoney(deal.value)}
            </span>
            <span className="num text-sm">{deal.probability}%</span>
          </p>
          <p className="flex h-[1.45em] items-center text-sm text-quiet">
            <CloseDate deal={deal} />
          </p>
        </div>
      </div>
    </div>
  );
}, looksTheSame);

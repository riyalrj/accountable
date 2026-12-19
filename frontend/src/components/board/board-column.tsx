import { Droppable } from "@hello-pangea/dnd";
import { PlusIcon } from "lucide-react";
import { memo, type ReactNode } from "react";

import { BoardCard } from "@/components/board/board-card";
import { FilledShape } from "@/components/filled-shape";
import { Button } from "@/components/ui/button";
import { total } from "@/lib/figures";
import { money, tightMoney } from "@/lib/format";
import type { Deal, StageName } from "@/lib/types";

type BoardColumnProps = {
  stage: StageName;
  /** From the top */
  deals: Deal[];
  onAdd: (stage: StageName) => void;
  /** Shown when there are no cards */
  empty?: ReactNode;
};

/**
 * One stage. The whole column scrolls and takes cards, including the space below the last one, with
 * its heading fixed at the top.
 */
export const BoardColumn = memo(function BoardColumn({
  stage,
  deals,
  onAdd,
  empty,
}: BoardColumnProps) {
  return (
    <section
      aria-label={stage}
      data-stage={stage}
      className="@container min-h-0 overflow-hidden rounded-t-[18px] bg-(--tint)"
    >
      <Droppable droppableId={stage}>
        {({ innerRef, droppableProps, placeholder }) => (
          <div
            ref={innerRef}
            {...droppableProps}
            className="h-full scroll-pt-[108px] overflow-x-hidden overflow-y-auto bg-inherit [scrollbar-color:transparent_transparent] [scrollbar-width:thin] focus-within:[scrollbar-color:var(--color-scrollbar)_transparent] hover:[scrollbar-color:var(--color-scrollbar)_transparent]"
          >
            {/* As wide as the column, so the cards don't move when there's a scroll bar */}
            <div className="w-[100cqw] bg-inherit px-3 pb-3">
              <Heading stage={stage} deals={deals} onAdd={onAdd} />
              {deals.map((deal, index) => (
                <BoardCard key={deal.id} deal={deal} index={index} />
              ))}
              {placeholder}
              {deals.length === 0 && empty}
            </div>
          </div>
        )}
      </Droppable>
    </section>
  );
});

/** Up to this, a column is wide enough for the whole figure. */
const ROOM_FOR = 10_000_000;

function Heading({ stage, deals, onAdd }: Pick<BoardColumnProps, "stage" | "deals" | "onAdd">) {
  const { count, value, expected } = total(deals);
  return (
    <header className="sticky top-0 z-10 bg-inherit pt-3.5 pb-3.5 pl-0.5">
      <div className="flex items-center gap-[7px]">
        <h2 className="text-[16px]">{stage}</h2>
        <span className="num text-[14px]" aria-label={`${count} deals`}>
          {count}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7 text-ink hover:bg-panel"
          aria-label={`Add a deal at ${stage}`}
          title={`Add a deal at ${stage}`}
          onClick={() => onAdd(stage)}
        >
          <PlusIcon />
        </Button>
      </div>
      <div className="mt-2 flex items-center gap-2.5 @max-[200px]:gap-2">
        <FilledShape
          stage={stage}
          percent={value ? (expected / value) * 100 : 0}
          className="size-11 shrink-0 rounded-[10px] bg-panel @max-[200px]:size-9"
        />
        <div>
          <p
            className="num text-[18px] leading-[1.3] font-semibold tracking-[-0.06em]"
            title={money(value)}
          >
            {tightMoney(value, ROOM_FOR)}
          </p>
          <p className="text-sm tracking-[-0.01em] whitespace-nowrap @max-[200px]:text-[12px]">
            <span className="num" title={money(expected)}>
              {tightMoney(expected, ROOM_FOR)}
            </span>{" "}
            expected
          </p>
        </div>
      </div>
    </header>
  );
}

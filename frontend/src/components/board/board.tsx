import { DragDropContext, type DraggableLocation } from "@hello-pangea/dnd";
import { useMemo, useState } from "react";

import { BoardColumn } from "@/components/board/board-column";
import { useMoves } from "@/components/board/use-moves";
import { DealForm } from "@/components/deal-form";
import { inColumn } from "@/lib/board";
import { total } from "@/lib/figures";
import { money } from "@/lib/format";
import { useStages } from "@/lib/stages";
import type { Deal, StageName } from "@/lib/types";

const HOW_TO_MOVE =
  "Press Enter to open the deal. To move the card, press Space, then the arrow keys, then Space to drop it. Escape puts it back.";

/** The six columns, with the open pipeline's totals above them. */
export function Board({ deals: saved }: { deals: Deal[] }) {
  const { stages } = useStages();
  const { deals, pickUp, letGo, drop } = useMoves(saved);
  const [adding, setAdding] = useState<StageName | null>(null);

  const columns = useMemo(
    () => stages.map((stage) => ({ stage, deals: inColumn(deals, stage.name) })),
    [stages, deals],
  );
  const open = total(columns.flatMap(({ stage, deals }) => (stage.open ? deals : [])));

  // What a screen reader says while a card is moved
  const nameOf = (id: string) => deals.find((deal) => deal.id === Number(id))?.name;
  const placeOf = ({ droppableId, index }: DraggableLocation) =>
    `${droppableId}, place ${index + 1}`;

  return (
    <DragDropContext
      dragHandleUsageInstructions={HOW_TO_MOVE}
      onDragStart={({ draggableId, source }, { announce }) => {
        pickUp();
        announce(`Picked up ${nameOf(draggableId)} from ${placeOf(source)}.`);
      }}
      onDragUpdate={({ destination }, { announce }) =>
        announce(destination ? `${placeOf(destination)}.` : "Not over a column.")
      }
      onDragEnd={({ draggableId, source, destination }, { announce }) => {
        letGo();
        const stayed =
          !destination ||
          (destination.droppableId === source.droppableId && destination.index === source.index);
        if (stayed) return announce(`${nameOf(draggableId)} is back in ${placeOf(source)}.`);
        announce(`Dropped ${nameOf(draggableId)} in ${placeOf(destination)}.`);
        const to = stages.find(({ name }) => name === destination.droppableId)!;
        drop({ id: Number(draggableId), to, position: destination.index });
      }}
    >
      <div className="mb-5 flex items-end gap-12">
        <h1 className="mr-auto text-4xl">Pipeline</h1>
        <p className="mr-auto pb-[5px] font-serif text-[22px] leading-[1.2]">
          The fuller the square, the better the chance of a win.
        </p>
        <dl className="flex gap-10">
          <Total label="Open pipeline" value={open.value} />
          <Total label="Expected revenue" value={open.expected} />
        </dl>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(0,1fr))] gap-3">
        {columns.map(({ stage, deals: cards }, index) => (
          <BoardColumn
            key={stage.name}
            stage={stage.name}
            deals={cards}
            onAdd={setAdding}
            empty={
              deals.length === 0 &&
              index === 0 && (
                <p className="px-0.5">
                  Deals will appear here as cards. Add the first with the plus.
                </p>
              )
            }
          />
        ))}
      </div>
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
    </DragDropContext>
  );
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-[16px] leading-[1.2] font-medium tracking-[-0.015em]">{label}</dt>
      <dd className="num text-3xl leading-[1.2] font-semibold tracking-[-0.05em]">
        {money(value)}
      </dd>
    </div>
  );
}

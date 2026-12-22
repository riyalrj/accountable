import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { showUndo } from "@/components/undo-message";
import { request } from "@/lib/api";
import { applyMove, type Move } from "@/lib/board";
import { reloadAfterSave } from "@/lib/queries";
import type { Deal, Moved } from "@/lib/types";

/**
 * The deals as the board should show them: the saved ones, with the moves that are still being saved
 * applied on top. Moves are saved one at a time, in order. If one fails it's dropped, which sends the
 * card back, and a message says why.
 */
export function useMoves(saved: Deal[]) {
  const client = useQueryClient();
  const [waiting, setWaiting] = useState<Move[]>([]);
  const deals = useMemo(() => waiting.reduce(applyMove, saved), [waiting, saved]);

  const queue = useRef(Promise.resolve());
  const unsaved = useRef(0);
  // Nothing on the board changes while a card is in the hand. This settles when it's let go.
  const inHand = useRef<PromiseWithResolvers<void>>(undefined);

  async function save(move: Move, card: Deal) {
    let answer: Moved | undefined;
    let failure: unknown;
    try {
      answer = await request<Moved>("POST", `deals/${move.id}/move`, {
        stage: move.to.name,
        position: move.position,
      });
    } catch (error) {
      failure = error;
    }

    await inHand.current?.promise;
    unsaved.current -= 1;
    if (answer) {
      const { deal } = answer;
      client.setQueryData<Deal[]>(
        ["deals"],
        (old) => old && applyMove(old, move).map((other) => (other.id === deal.id ? deal : other)),
      );
      sayWhatChanged(answer, card);
    } else {
      toast(`${card.name} couldn't be moved. ${(failure as Error).message}`);
    }
    setWaiting((moves) => moves.filter((other) => other !== move));
    // Until every move is saved, what the backend has is behind what's on screen.
    if (unsaved.current === 0) void reloadAfterSave(client);
  }

  return {
    deals,
    pickUp() {
      inHand.current = Promise.withResolvers<void>();
    },
    letGo() {
      inHand.current?.resolve();
      inHand.current = undefined;
    },
    drop(move: Move) {
      const card = deals.find((deal) => deal.id === move.id)!;
      unsaved.current += 1;
      void client.cancelQueries({ queryKey: ["deals"] });
      setWaiting((moves) => [...moves, move]);
      queue.current = queue.current.then(() => save(move, card));
    },
  };
}

/** Only for a move to Won or Lost from another column, which is what Undo can put back */
function sayWhatChanged({ deal, stage_change_id, new_customer }: Moved, before: Deal) {
  if (stage_change_id === null || !["Won", "Lost"].includes(deal.stage)) return;
  const customer = new_customer ? ` ${new_customer} is now a customer.` : "";
  showUndo({
    children: deal.stage === "Won" ? `Deal won.${customer}` : `${deal.name} marked as lost.`,
    stageChangeId: stage_change_id,
    undone: `${deal.name} is back in ${before.stage}`,
  });
}

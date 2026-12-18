import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useSave } from "@/lib/queries";

/** How long it stays once the pointer and the keyboard focus have left it */
export const STAYS_FOR = 10_000;

type UndoMessageProps = {
  children: string;
  stageChangeId: number;
  /** What to say once it's undone */
  undone: string;
  onClose: () => void;
};

/** Says what a move to Won or Lost changed, and offers to put it back (B8). */
export function UndoMessage({ children, stageChangeId, undone, onClose }: UndoMessageProps) {
  const save = useSave();
  const [undoing, setUndoing] = useState(false);
  const text = useRef<HTMLParagraphElement>(null);

  // The message library stops its countdown for the pointer but not for the keyboard, so the
  // countdown is here. It starts again each time the pointer or the focus leaves.
  const close = useRef(onClose);
  useEffect(() => {
    const message = text.current!.closest("li") ?? text.current!.parentElement!;
    const holding = new Set<string>();
    const listening = new AbortController();
    let timer: number;
    const wait = () => {
      window.clearTimeout(timer);
      if (holding.size === 0) timer = window.setTimeout(() => close.current(), STAYS_FOR);
    };
    for (const [by, starts, ends] of [
      ["pointer", "mouseenter", "mouseleave"],
      ["focus", "focusin", "focusout"],
    ]) {
      const { signal } = listening;
      message.addEventListener(starts, () => (holding.add(by), wait()), { signal });
      message.addEventListener(ends, () => (holding.delete(by), wait()), { signal });
    }
    wait();
    return () => {
      window.clearTimeout(timer);
      listening.abort();
    };
  }, []);

  async function undo() {
    setUndoing(true);
    try {
      await save("POST", `stage-changes/${stageChangeId}/undo`);
      toast(undone);
    } catch (error) {
      toast((error as Error).message);
      // Trying again only helps if the backend couldn't be reached.
      if (!(error instanceof ApiError)) return setUndoing(false);
    }
    onClose();
  }

  return (
    <div className="-my-0.5 -mr-2 flex items-center gap-[26px]">
      <p ref={text}>{children}</p>
      <Button
        size="small"
        variant="main"
        className="h-[33.75px] rounded-[8px]! px-3.5 text-base"
        disabled={undoing}
        onClick={() => void undo()}
      >
        Undo
      </Button>
    </div>
  );
}

/** Shows it along with the app's other messages, so it stays while the person looks elsewhere. */
export function showUndo(message: Omit<UndoMessageProps, "onClose">) {
  toast.custom((id) => <UndoMessage {...message} onClose={() => toast.dismiss(id)} />, {
    duration: Infinity,
  });
}

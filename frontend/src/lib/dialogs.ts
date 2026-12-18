import { useState } from "react";

type Open<T> = { action: "add" } | { action: "edit" | "delete"; record: T };

/** Which of a screen's dialogs is open, if any. */
export function useDialogs<T>() {
  const [open, setOpen] = useState<Open<T> | null>(null);
  return {
    open,
    add: () => setOpen({ action: "add" }),
    edit: (record: T) => setOpen({ action: "edit", record }),
    remove: (record: T) => setOpen({ action: "delete", record }),
    close: () => setOpen(null),
  };
}

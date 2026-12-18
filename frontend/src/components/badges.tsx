/** Stages, statuses and lateness. Each has its name written as well as its color. */

import { cn } from "cn";
import { ClockAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

import { isLate, showDay } from "@/lib/dates";
import { STATUS_NAMES } from "@/lib/format";
import type { Deal, StageName, Status } from "@/lib/types";

const badgeStyle =
  "inline-flex items-center gap-1.5 rounded-full bg-(--tint) py-1 pr-2.5 pl-2 text-sm leading-none font-medium whitespace-nowrap";

const Dot = () => <span className="size-2.5 rounded-[3px] bg-(--c)" />;

export function StageBadge({ stage }: { stage: StageName }) {
  return (
    <span data-stage={stage} className={badgeStyle}>
      <Dot />
      {stage}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span data-status={status} className={badgeStyle}>
      <Dot />
      {STATUS_NAMES[status]}
    </span>
  );
}

/** The icon and the word, in the one color kept for what needs attention */
export function Alert({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-semibold text-alert", className)}>
      <ClockAlertIcon className="size-[1.15em] shrink-0 self-center" />
      {children}
    </span>
  );
}

/** A deal's close date, with "Late" before it if the deal is still open after it */
export function CloseDate({ deal }: { deal: Pick<Deal, "stage" | "close_date"> }) {
  if (!deal.close_date) return null;
  return (
    <span className="inline-flex items-baseline gap-1.5 align-middle whitespace-nowrap">
      {isLate(deal) && <Alert>Late</Alert>}
      <span className="num">{showDay(deal.close_date)}</span>
    </span>
  );
}

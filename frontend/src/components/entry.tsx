/** The pieces shared by timelines and the dashboard's lists. */

import { cn } from "cn";
import {
  ArrowRightLeftIcon,
  CheckIcon,
  type LucideIcon,
  MailIcon,
  PhoneIcon,
  StickyNoteIcon,
} from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { useSave } from "@/lib/queries";
import type { Activity, ActivityType, Entry } from "@/lib/types";

const ICONS: Record<ActivityType, LucideIcon> = {
  note: StickyNoteIcon,
  call: PhoneIcon,
  email: MailIcon,
};

/** The icon for a kind of activity, or for a change of stage in the color of the new one */
export function EntryIcon({ entry }: { entry: Entry }) {
  const isMove = entry.kind === "stage_change";
  const Icon = isMove ? ArrowRightLeftIcon : ICONS[entry.type];
  return (
    <span
      aria-hidden
      data-stage={isMove ? entry.to_stage : undefined}
      className="grid size-[30px] shrink-0 place-items-center rounded-full bg-page data-stage:bg-(--icon-tint)"
    >
      <Icon className="size-[15px]" />
    </span>
  );
}

export const entryText = (entry: Entry) =>
  entry.kind === "activity"
    ? entry.description
    : `Moved from ${entry.from_stage} to ${entry.to_stage}`;

export const byWords = (entry: Entry) => (entry.kind === "activity" ? "Added by" : "Moved by");

/** "Added by Alex Rivera", or "Moved by Jordan Lee" for a change of stage (A5) */
export const entryBy = (entry: Entry) => `${byWords(entry)} ${entry.by}`;

/** The contact or deal an entry was logged on, linked to its page */
export function RecordOf({ entry, className }: { entry: Entry; className?: string }) {
  const isDeal = entry.deal_id !== null;
  const to = isDeal ? `/deals/${entry.deal_id}` : `/contacts/${(entry as Activity).contact_id}`;
  return (
    <Link
      to={to}
      className={cn(
        "relative top-px block truncate text-[14px] leading-[21.75px] text-quiet hover:underline",
        className,
      )}
    >
      {isDeal ? entry.deal_name : (entry as Activity).contact_name}
    </Link>
  );
}

/** The circle beside a follow-up, which marks it done, or not done again */
export function DoneButton({ activity }: { activity: Activity }) {
  const { id, description, done } = activity;
  const save = useSave();
  const saving = useRef(false);

  async function change() {
    if (saving.current) return;
    saving.current = true;
    try {
      await save("PATCH", `activities/${id}`, { done: !done });
      toast(done ? "Marked not done" : "Marked done");
    } catch (error) {
      toast((error as Error).message);
    }
    saving.current = false;
  }

  const label = done ? "Mark not done" : "Mark done";
  return (
    <button
      type="button"
      aria-label={`${label}: ${description}`}
      title={label}
      onClick={() => void change()}
      className={cn(
        "grid size-[22px] shrink-0 place-items-center rounded-full transition-colors",
        done
          ? "bg-green text-midnight hover:bg-hover hover:text-ink"
          : "bg-page text-transparent inset-ring-[1.5px] inset-ring-circle hover:bg-green hover:text-midnight hover:inset-ring-0",
      )}
    >
      <CheckIcon className="size-4" />
    </button>
  );
}

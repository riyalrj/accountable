import { cn } from "cn";
import { ClockAlertIcon } from "lucide-react";
import { useState } from "react";

import { DoneButton, RecordOf } from "@/components/entry";
import { Panel } from "@/components/panel";
import { showDue } from "@/lib/dates";
import type { Activity } from "@/lib/types";

const SHOWN_AT_FIRST = 8;

/** Follow-ups that aren't done, soonest first. */
export function FollowUps({ followUps, className }: { followUps: Activity[]; className?: string }) {
  const [showAll, setShowAll] = useState(false);
  const hasMore = followUps.length > SHOWN_AT_FIRST;
  const shown = showAll ? followUps : followUps.slice(0, SHOWN_AT_FIRST);

  return (
    <Panel className={cn("flex flex-col", className)}>
      <h2 className="text-lg">Follow-ups</h2>
      {followUps.length === 0 && (
        <p className="mt-3 text-quiet">
          Nothing to follow up. Set a follow-up date when you log an activity, and it will be listed
          here.
        </p>
      )}
      <ul
        className={cn(
          "mt-5 flex flex-col gap-[17px]",
          // With a full list, the rows spread out to the height of the charts beside them. With every
          // follow-up showing, the list scrolls at that height.
          hasMore && "grow justify-between",
          hasMore &&
            showAll &&
            "-mr-3 h-0 justify-start overflow-y-auto pr-3 [scrollbar-width:thin]",
        )}
      >
        {shown.map((activity) => (
          <FollowUp key={activity.id} activity={activity} />
        ))}
      </ul>
      {hasMore && (
        <button
          type="button"
          className="mt-3 self-start py-1.5 text-[14px] font-semibold text-green-ink underline-offset-[3px] hover:underline"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? `Show the first ${SHOWN_AT_FIRST}` : `Show all ${followUps.length}`}
        </button>
      )}
    </Panel>
  );
}

function FollowUp({ activity }: { activity: Activity }) {
  const due = showDue(activity.follow_up_date!);
  return (
    <li className="flex shrink-0 items-start gap-3">
      <DoneButton activity={activity} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium break-words">{activity.description}</p>
        <RecordOf entry={activity} />
      </div>
      <span
        className={cn(
          "num inline-flex items-center gap-[5px] pt-0.5 text-sm whitespace-nowrap",
          due.state === "upcoming" ? "text-quiet" : "font-semibold",
          due.state === "overdue" && "text-alert",
        )}
      >
        {due.state === "overdue" && <ClockAlertIcon className="size-[1.15em]" />}
        {due.text}
      </span>
    </li>
  );
}

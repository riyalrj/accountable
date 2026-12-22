import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { ActivityForm } from "@/components/activity-form";
import { Alert } from "@/components/badges";
import { ConfirmDelete } from "@/components/delete-dialog";
import { RecordLink } from "@/components/details";
import { DoneButton, EntryIcon, entryBy, entryText } from "@/components/entry";
import { Panel } from "@/components/panel";
import { Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { showDay, showDue, showTime } from "@/lib/dates";
import { useDialogs } from "@/lib/dialogs";
import { ACTIVITY_NAMES } from "@/lib/format";
import { useTimeline } from "@/lib/queries";
import type { Activity, Entry } from "@/lib/types";

type TimelineProps = { of: "contacts" | "deals"; id: number };

/** Everything that has happened on a contact or deal, newest first. */
export function Timeline({ of, id }: TimelineProps) {
  const query = useTimeline(of, id);
  const { open, add, edit, remove, close } = useDialogs<Activity>();
  const on = of === "contacts" ? { contact_id: id } : { deal_id: id };

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Timeline</h2>
        <Button variant="main" onClick={add}>
          <PlusIcon />
          Log activity
        </Button>
      </div>
      <Loaded query={query}>
        {(entries) =>
          entries.length === 0 ? (
            <p className="mt-3 text-quiet">
              Notes, calls and emails will appear here, along with each change of stage.
            </p>
          ) : (
            <ul className="mt-5 grid gap-6">
              {entries.map((entry) => (
                <TimelineEntry
                  key={`${entry.kind}-${entry.id}`}
                  entry={entry}
                  // A contact's timeline includes their deals' entries, so those say which deal.
                  namesDeal={of === "contacts"}
                  onEdit={edit}
                  onDelete={remove}
                />
              ))}
            </ul>
          )
        }
      </Loaded>
      {open?.action === "add" && <ActivityForm on={on} onClose={close} />}
      {open?.action === "edit" && <ActivityForm on={on} activity={open.record} onClose={close} />}
      {open?.action === "delete" && <DeleteActivity activity={open.record} onClose={close} />}
    </Panel>
  );
}

type TimelineEntryProps = {
  entry: Entry;
  namesDeal: boolean;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
};

function TimelineEntry({ entry, namesDeal, onEdit, onDelete }: TimelineEntryProps) {
  const text = entryText(entry);
  return (
    <li className="flex items-start gap-3">
      <EntryIcon entry={entry} />
      <div className="min-w-0 flex-1 pt-1">
        <p className="font-medium break-words whitespace-pre-line">
          {entry.kind === "activity" && (
            <span className="sr-only">{ACTIVITY_NAMES[entry.type]}: </span>
          )}
          {text}
        </p>
        <p className="text-[14px] text-quiet">{entryBy(entry)}</p>
        {namesDeal && entry.deal_id && (
          <p className="text-[14px]">
            <RecordLink to={`/deals/${entry.deal_id}`} name={entry.deal_name} />
          </p>
        )}
        {entry.kind === "activity" && entry.follow_up_date && (
          <FollowUp activity={entry} day={entry.follow_up_date} />
        )}
      </div>
      <time dateTime={entry.at} className="num pt-1.5 text-sm whitespace-nowrap text-quiet">
        {showTime(entry.at)}
      </time>
      <div className="flex w-16 shrink-0">
        {entry.kind === "activity" && (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit: ${text}`}
              title="Edit"
              onClick={() => onEdit(entry)}
            >
              <PencilIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hover:text-alert"
              aria-label={`Delete: ${text}`}
              title="Delete"
              onClick={() => onDelete(entry)}
            >
              <Trash2Icon />
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

function FollowUp({ activity, day }: { activity: Activity; day: string }) {
  const due = showDue(day);
  return (
    <div className="mt-2 flex items-center gap-2 text-[14px]">
      <DoneButton activity={activity} />
      {activity.done ? (
        <span className="text-quiet">Follow-up done, was due {showDay(day)}</span>
      ) : due.state === "overdue" ? (
        <Alert>Follow-up {due.text}</Alert>
      ) : (
        <span>Follow up {due.state === "today" ? "today" : `on ${due.text}`}</span>
      )}
    </div>
  );
}

function DeleteActivity({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const name = ACTIVITY_NAMES[activity.type];
  const { description } = activity;
  const text = description.length > 120 ? `${description.slice(0, 120).trimEnd()}...` : description;
  return (
    <ConfirmDelete
      title={`Delete this ${name.toLowerCase()}?`}
      address={`activities/${activity.id}`}
      done={`${name} deleted`}
      onClose={onClose}
    >
      {`"${text}" will be removed${activity.follow_up_date ? ", with its follow-up" : ""}. This can't be undone.`}
    </ConfirmDelete>
  );
}

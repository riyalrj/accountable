import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Problem } from "@/components/problem";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { isMissing } from "@/lib/api";
import { plural } from "@/lib/format";
import { useContact, useDeal, useOrganization, useReloadIfGone, useSave } from "@/lib/queries";
import type { ContactPage, DealPage, Kind, OrganizationPage } from "@/lib/types";

type ConfirmDeleteProps = {
  title: string;
  /** What will happen, or undefined while that's being worked out */
  children: string | undefined;
  /** Why that couldn't be worked out, and how to try again if that could help */
  problem?: { message: string; retry?: () => void };
  /** Where the record is in the API: deals/12 */
  address: string;
  /** The short message to show afterwards */
  done: string;
  onClose: () => void;
  onDeleted?: () => void;
};

/** Asks before anything is deleted. */
export function ConfirmDelete({
  title,
  children,
  problem,
  address,
  done,
  onClose,
  onDeleted,
}: ConfirmDeleteProps) {
  const save = useSave();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setDeleting(true);
    try {
      await save("DELETE", address);
      toast(done);
      onClose();
      onDeleted?.();
    } catch (failure) {
      setError((failure as Error).message);
      setDeleting(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle className="break-words">{title}</AlertDialogTitle>
        <AlertDialogDescription className={problem ? undefined : "min-h-[2.9em]"}>
          {children ??
            (problem ? "The linked records couldn't be checked." : "Checking what it's linked to")}
        </AlertDialogDescription>
        {problem && (
          <Problem className="mt-4" onRetry={problem.retry}>
            {problem.message}
          </Problem>
        )}
        {error && <Problem className="mt-4">{error}</Problem>}
        <div className="mt-6 flex justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button variant="soft">Cancel</Button>
          </AlertDialogCancel>
          <Button variant="delete" disabled={!children || deleting} onClick={() => void confirm()}>
            Delete
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type DeleteRecordProps = {
  kind: Kind;
  record: { id: number; name: string };
  onClose: () => void;
  onDeleted?: () => void;
};

/** Says what will happen to the linked records, with the counts as they are now (T8). */
export function DeleteRecord(props: DeleteRecordProps) {
  const Ask = { organizations: DeleteOrganization, contacts: DeleteContact, deals: DeleteDeal }[
    props.kind
  ];
  return <Ask {...props} />;
}

type AskProps<Page> = DeleteRecordProps & {
  query: UseQueryResult<Page>;
  consequences: (page: Page) => string;
};

function Ask<Page>({ kind, record, query, consequences, ...props }: AskProps<Page>) {
  const { data, error, refetch } = query;
  const gone = isMissing(error);
  useReloadIfGone(kind, gone);
  // A record that's gone won't come back, so there's nothing to try again.
  const retry = gone ? undefined : () => void refetch();
  return (
    <ConfirmDelete
      title={`Delete ${record.name}?`}
      address={`${kind}/${record.id}`}
      done={`${record.name} deleted`}
      problem={error && data === undefined ? { message: error.message, retry } : undefined}
      {...props}
    >
      {data && consequences(data)}
    </ConfirmDelete>
  );
}

const CANNOT_UNDO = "This can't be undone.";

function DeleteOrganization(props: DeleteRecordProps) {
  return <Ask {...props} query={useOrganization(props.record.id)} consequences={forOrganization} />;
}

function DeleteContact(props: DeleteRecordProps) {
  return <Ask {...props} query={useContact(props.record.id)} consequences={forContact} />;
}

function DeleteDeal(props: DeleteRecordProps) {
  return <Ask {...props} query={useDeal(props.record.id)} consequences={forDeal} />;
}

/** "4 contacts and 2 deals", leaving out anything there's none of */
const list = (...counts: [count: number, one: string, many?: string][]) =>
  counts.flatMap(([count, ...noun]) => (count ? plural(count, ...noun) : [])).join(" and ");

export function forOrganization({ contacts, deals }: OrganizationPage) {
  const kept = list([contacts.length, "contact"], [deals.length, "deal"]);
  if (!kept) return `It has no contacts or deals. ${CANNOT_UNDO}`;
  return `Its ${kept} will be kept, with no organization set. ${CANNOT_UNDO}`;
}

export function forContact({ deals, activity_count }: ContactPage) {
  const kept = list([deals.length, "deal"]);
  const gone = list([activity_count, "activity", "activities"]);
  const sentences = [
    kept && `They're the main contact for ${kept}, which will be kept with no main contact set.`,
    gone && `The ${gone} logged on them will be deleted too.`,
    CANNOT_UNDO,
  ];
  return sentences.filter(Boolean).join(" ");
}

export function forDeal({ activity_count, stage_change_count }: DealPage) {
  const gone = list(
    [activity_count, "activity", "activities"],
    [stage_change_count, "stage change"],
  );
  const sentences = [
    gone && `Its ${gone} will be deleted too.`,
    "Its organization and main contact will be kept.",
    CANNOT_UNDO,
  ];
  return sentences.filter(Boolean).join(" ");
}

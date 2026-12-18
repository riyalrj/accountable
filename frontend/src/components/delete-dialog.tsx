import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import { useContact, useDeal, useOrganization, useSave } from "@/lib/queries";
import type { ContactPage, DealPage, Kind, OrganizationPage } from "@/lib/types";

type ConfirmDeleteProps = {
  title: string;
  /** What will happen, or undefined while that's being worked out */
  children: string | undefined;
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
        <AlertDialogDescription className="min-h-[2.9em]">
          {children ?? "Checking what it's linked to"}
        </AlertDialogDescription>
        {error && (
          <p role="alert" className="mt-4 rounded-control bg-alert-wash px-4 py-3 text-alert">
            {error}
          </p>
        )}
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

function Ask({
  kind,
  record,
  consequences,
  ...props
}: DeleteRecordProps & { consequences: string | undefined }) {
  return (
    <ConfirmDelete
      title={`Delete ${record.name}?`}
      address={`${kind}/${record.id}`}
      done={`${record.name} deleted`}
      {...props}
    >
      {consequences}
    </ConfirmDelete>
  );
}

const CANNOT_UNDO = "This can't be undone.";

function DeleteOrganization(props: DeleteRecordProps) {
  const { data } = useOrganization(props.record.id);
  return <Ask {...props} consequences={data && forOrganization(data)} />;
}

function DeleteContact(props: DeleteRecordProps) {
  const { data } = useContact(props.record.id);
  return <Ask {...props} consequences={data && forContact(data)} />;
}

function DeleteDeal(props: DeleteRecordProps) {
  const { data } = useDeal(props.record.id);
  return <Ask {...props} consequences={data && forDeal(data)} />;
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

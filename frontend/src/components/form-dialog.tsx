import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import { Problem } from "@/components/problem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";

type Lists = Record<string, UseQueryResult<unknown>>;

type FormDialogProps<Values extends FieldValues> = {
  title: string;
  form: UseFormReturn<Values>;
  /** What the button that saves says */
  action: string;
  /** Saves, and returns the short message to show afterwards */
  save: (values: Values) => Promise<string>;
  /** The lists its fields choose from, by name: { organizations } */
  lists?: Lists;
  /** The field that gets the focus when it opens, if that isn't the first one */
  firstFocus?: Path<Values>;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A form in a dialog. It closes once it's saved. If that fails it stays open with what was typed,
 * and says what went wrong: beside the field if it's about one, or above the buttons.
 */
export function FormDialog<Values extends FieldValues>({
  title,
  form,
  action,
  save,
  lists = {},
  firstFocus,
  onClose,
  children,
}: FormDialogProps<Values>) {
  const { errors, isDirty, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      toast(await save(values));
      onClose();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      const wrong = error instanceof ApiError ? Object.entries(error.fields) : [];
      const [inForm, elsewhere] = [
        wrong.filter(([field]) => field in values),
        wrong.filter(([field]) => !(field in values)),
      ];
      for (const [field, message] of inForm) {
        form.setError(field as Path<Values>, { message }, { shouldFocus: field === inForm[0][0] });
      }
      if (inForm.length === 0 || elsewhere.length > 0) {
        form.setError("root", { message: elsewhere[0]?.[1] ?? error.message });
      }
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(event) => {
          if (!firstFocus) return;
          event.preventDefault();
          form.setFocus(firstFocus);
        }}
        // A click beside the form shouldn't throw away what's been typed.
        onInteractOutside={(event) => isDirty && event.preventDefault()}
      >
        <DialogTitle>{title}</DialogTitle>
        <form onSubmit={submit} noValidate className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
          {children}
          <ListsProblem lists={lists} />
          {errors.root && <Problem className="col-span-2">{errors.root.message}</Problem>}
          <div className="col-span-2 mt-2 flex justify-end gap-2">
            <Button variant="soft" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="main" disabled={isSubmitting}>
              {action}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Says which lists couldn't be loaded. It stays there while they're being tried again. */
function ListsProblem({ lists }: { lists: Lists }) {
  const failed = Object.entries(lists).filter(([, list]) => !list.data && list.isFetched);
  if (failed.length === 0) return null;
  const names = failed.map(([name]) => name).join(" and ");
  const error = failed.find(([, list]) => list.error)?.[1].error;
  return (
    <Problem
      className="col-span-2"
      retrying={failed.some(([, list]) => list.isFetching)}
      onRetry={() => failed.forEach(([, list]) => void list.refetch())}
    >
      The {names} couldn't be loaded. {error?.message}
    </Problem>
  );
}

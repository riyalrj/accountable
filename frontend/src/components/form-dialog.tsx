import type { ReactNode } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";

type FormDialogProps<Values extends FieldValues> = {
  title: string;
  form: UseFormReturn<Values>;
  /** What the button that saves says */
  action: string;
  /** Saves, and returns the short message to show afterwards */
  save: (values: Values) => Promise<string>;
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
        // A click beside the form shouldn't throw away what's been typed.
        onInteractOutside={(event) => isDirty && event.preventDefault()}
      >
        <DialogTitle>{title}</DialogTitle>
        <form onSubmit={submit} noValidate className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
          {children}
          {errors.root && (
            <p role="alert" className="col-span-2 rounded-control bg-alert-wash px-4 py-3 text-alert">
              {errors.root.message}
            </p>
          )}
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

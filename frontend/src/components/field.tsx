import { cn } from "cn";
import { type ReactNode, useId } from "react";

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };

type FieldProps = {
  label: string;
  error?: { message?: string };
  hint?: string;
  className?: string;
  /** Draws the control, which has to take these props so the label and the message belong to it */
  children: (control: ControlProps) => ReactNode;
};

/** A control with its label above, and what's wrong with it below. */
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const note = error?.message ?? hint;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-[14px] font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn("text-sm", error ? "text-alert" : "text-quiet")}>
          {note}
        </p>
      )}
    </div>
  );
}

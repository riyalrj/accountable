import { useId } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fromTimeInput, otherZone, toTimeInput } from "@/lib/dates";
import { ACTIVITY_NAMES } from "@/lib/format";
import { changed, hasHappened, required } from "@/lib/forms";
import { useSave } from "@/lib/queries";
import type { Activity, ActivityType } from "@/lib/types";

type ActivityFormProps = {
  /** The contact or deal a new activity is for */
  on: { contact_id: number } | { deal_id: number };
  activity?: Activity;
  onClose: () => void;
};

/** Logs a note, call or email, or edits the one it's given. */
export function ActivityForm({ on, activity, onClose }: ActivityFormProps) {
  const save = useSave();
  const form = useForm({
    defaultValues: {
      type: activity?.type ?? ("note" as ActivityType),
      description: activity?.description ?? "",
      happened_at: toTimeInput(activity?.at),
      follow_up_date: activity?.follow_up_date ?? "",
    },
  });
  const { errors, defaultValues } = form.formState;
  const zone = otherZone();

  return (
    <FormDialog
      title={activity ? "Edit activity" : "Log an activity"}
      action={activity ? "Save changes" : "Log activity"}
      form={form}
      firstFocus="description"
      onClose={onClose}
      save={async ({ happened_at, follow_up_date, ...typed }) => {
        const values = {
          ...typed,
          follow_up_date: follow_up_date || null,
          // The box only goes down to the minute. Left alone, a new activity happens when it's
          // saved, and an old one keeps its exact time.
          ...(happened_at !== defaultValues?.happened_at && {
            happened_at: fromTimeInput(happened_at),
          }),
        };
        if (activity) {
          await save("PATCH", `activities/${activity.id}`, changed(activity, values));
          return "Changes saved";
        }
        await save("POST", "activities", { ...on, ...values });
        return `${ACTIVITY_NAMES[values.type]} logged`;
      }}
    >
      <TypeChoice register={() => form.register("type")} />
      <Field label="What happened" error={errors.description} className="col-span-2">
        {(control) => (
          <Textarea
            {...control}
            {...form.register("description", { validate: required("Say what happened.") })}
          />
        )}
      </Field>
      <Field
        label="When"
        // Only when this computer's clock shows another time, so the box isn't read as local time
        hint={zone ? `In the team's time zone, ${zone.replaceAll("_", " ")}` : undefined}
        error={errors.happened_at}
      >
        {(control) => (
          <Input
            {...control}
            type="datetime-local"
            className="num"
            max={toTimeInput()}
            {...form.register("happened_at", { validate: hasHappened })}
          />
        )}
      </Field>
      <Field
        label="Follow up on"
        hint="Optional. It's on the dashboard until it's done."
        error={errors.follow_up_date}
      >
        {(control) => (
          <Input {...control} type="date" className="num" {...form.register("follow_up_date")} />
        )}
      </Field>
    </FormDialog>
  );
}

function TypeChoice({ register }: { register: () => object }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="col-span-2 grid gap-1.5">
      <span id={id} className="text-[14px] font-medium">
        Type
      </span>
      <div className="flex gap-1">
        {Object.entries(ACTIVITY_NAMES).map(([type, name]) => (
          <label
            key={type}
            className="cursor-pointer rounded-full px-4 py-2 font-medium outline-offset-2 outline-cerulean-ink transition-colors hover:bg-page has-checked:bg-chosen has-checked:text-on-chosen has-focus-visible:outline-2"
          >
            <input type="radio" value={type} className="sr-only" {...register()} />
            {name}
          </label>
        ))}
      </div>
    </div>
  );
}

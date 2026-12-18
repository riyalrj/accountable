import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";

import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { LinkPicker } from "@/components/link-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isClosed, today } from "@/lib/dates";
import { parseNumber } from "@/lib/format";
import { changed, isCloseDate, isDollars, isPercentage, required } from "@/lib/forms";
import { useContacts, useOrganizations, useSave } from "@/lib/queries";
import { useStages } from "@/lib/stages";
import type { Deal, StageName } from "@/lib/types";

type DealFormProps = {
  deal?: Deal;
  /** Where a new deal starts. The board's add buttons use this. */
  stage?: StageName;
  onClose: () => void;
};

/**
 * Adds a deal, or edits the one it's given. Choosing a stage fills in its usual probability, and
 * today's date for Won or Lost, so they can be seen and changed before saving (D4).
 */
export function DealForm({ deal, stage: firstStage = "New", onClose }: DealFormProps) {
  const save = useSave();
  const { stages, usualProbability } = useStages();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const startsAt = deal?.stage ?? firstStage;
  const form = useForm({
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: deal?.organization_id ?? null,
      contact_id: deal?.contact_id ?? null,
      stage: startsAt,
      value: deal ? deal.value.toLocaleString("en-US") : "",
      probability: String(deal?.probability ?? usualProbability(startsAt)),
      close_date: deal?.close_date ?? (isClosed(startsAt) ? today() : ""),
    },
  });
  const { errors } = form.formState;
  const closed = isClosed(form.watch("stage"));

  // The date to go back to if Won or Lost is chosen and then changed
  const dateBeforeClosing = useRef(deal?.close_date ?? "");

  function chooseStage(next: StageName) {
    if (!isClosed(form.getValues("stage"))) {
      dateBeforeClosing.current = form.getValues("close_date");
    }
    form.setValue("stage", next, { shouldDirty: true });
    if (deal && next === deal.stage) {
      form.setValue("probability", String(deal.probability));
      form.setValue("close_date", deal.close_date ?? "");
    } else {
      form.setValue("probability", String(usualProbability(next)));
      form.setValue("close_date", isClosed(next) ? today() : dateBeforeClosing.current);
    }
    form.clearErrors(["probability", "close_date"]);
  }

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add a deal"}
      action={deal ? "Save changes" : "Add deal"}
      form={form}
      lists={{ organizations, contacts }}
      onClose={onClose}
      save={async (typed) => {
        const values = {
          ...typed,
          value: parseNumber(typed.value),
          probability: parseNumber(typed.probability),
          close_date: typed.close_date || null,
        };
        if (!deal) {
          await save("POST", "deals", values);
          return `${values.name.trim()} added`;
        }
        const { probability, close_date } = values;
        await save("PATCH", `deals/${deal.id}`, {
          ...changed(deal, values),
          // With a new stage, these are what the person saw and agreed to. Left out, the backend
          // would fill in its own.
          ...(values.stage !== deal.stage && { probability, close_date }),
        });
        return "Changes saved";
      }}
    >
      <Field label="Name" error={errors.name} className="col-span-2">
        {(control) => (
          <Input
            {...control}
            {...form.register("name", { validate: required("Enter the deal's name.") })}
          />
        )}
      </Field>
      <Field label="Organization" error={errors.organization_id}>
        {(control) => (
          <Controller
            control={form.control}
            name="organization_id"
            render={({ field }) => (
              <LinkPicker
                {...control}
                noun="organization"
                options={organizations.data ?? []}
                linked={deal && { id: deal.organization_id, name: deal.organization_name }}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </Field>
      <Field label="Main contact" error={errors.contact_id}>
        {(control) => (
          <Controller
            control={form.control}
            name="contact_id"
            render={({ field }) => (
              <LinkPicker
                {...control}
                noun="main contact"
                options={(contacts.data ?? []).map(({ id, name, organization_name }) => ({
                  id,
                  name,
                  detail: organization_name,
                }))}
                linked={deal && { id: deal.contact_id, name: deal.contact_name }}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </Field>
      <Field label="Value in US dollars" error={errors.value}>
        {(control) => (
          <Input
            {...control}
            inputMode="numeric"
            className="num"
            {...form.register("value", { validate: isDollars })}
          />
        )}
      </Field>
      <Field label="Stage" error={errors.stage}>
        {(control) => (
          <Select
            value={form.watch("stage")}
            onValueChange={(next) => chooseStage(next as StageName)}
          >
            <SelectTrigger {...control}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stages.map(({ name }) => (
                <SelectItem key={name} value={name}>
                  <span data-stage={name} className="flex items-center gap-2">
                    <span className="size-3 rounded-[3px] bg-(--c)" />
                    {name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field
        label="Chance of winning, %"
        error={errors.probability}
        hint={closed ? `Always ${form.watch("probability")}% for ${form.watch("stage")}` : undefined}
      >
        {(control) => (
          <Input
            {...control}
            inputMode="numeric"
            className="num"
            readOnly={closed}
            {...form.register("probability", { validate: isPercentage })}
          />
        )}
      </Field>
      <Field label={closed ? "Closed on" : "Expected close date"} error={errors.close_date}>
        {(control) => (
          <Input
            {...control}
            type="date"
            className="num"
            max={closed ? today() : undefined}
            {...form.register("close_date", {
              validate: (value) => isCloseDate(value, isClosed(form.getValues("stage"))),
            })}
          />
        )}
      </Field>
    </FormDialog>
  );
}

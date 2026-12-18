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
import { STATUS_NAMES } from "@/lib/format";
import { changed, isEmail, required } from "@/lib/forms";
import { useOrganizations, useSave } from "@/lib/queries";
import type { Contact, Status } from "@/lib/types";

type ContactFormProps = { contact?: Contact; onClose: () => void };

/** Adds a contact, or edits the one it's given. A new contact starts as a lead. */
export function ContactForm({ contact, onClose }: ContactFormProps) {
  const save = useSave();
  const organizations = useOrganizations();
  const form = useForm({
    defaultValues: {
      name: contact?.name ?? "",
      job_title: contact?.job_title ?? "",
      organization_id: contact?.organization_id ?? null,
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      status: contact?.status ?? ("lead" as Status),
    },
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={contact ? "Edit contact" : "Add a contact"}
      action={contact ? "Save changes" : "Add contact"}
      form={form}
      lists={{ organizations }}
      onClose={onClose}
      save={async (values) => {
        if (contact) {
          await save("PATCH", `contacts/${contact.id}`, changed(contact, values));
          return "Changes saved";
        }
        await save("POST", "contacts", values);
        return `${values.name.trim()} added`;
      }}
    >
      <Field label="Name" error={errors.name} className="col-span-2">
        {(control) => (
          <Input
            {...control}
            {...form.register("name", { validate: required("Enter the contact's name.") })}
          />
        )}
      </Field>
      <Field label="Job title" error={errors.job_title}>
        {(control) => <Input {...control} {...form.register("job_title")} />}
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
                linked={contact && { id: contact.organization_id, name: contact.organization_name }}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </Field>
      <Field label="Email" error={errors.email}>
        {(control) => (
          <Input {...control} type="email" {...form.register("email", { validate: isEmail })} />
        )}
      </Field>
      <Field label="Phone" error={errors.phone}>
        {(control) => <Input {...control} type="tel" {...form.register("phone")} />}
      </Field>
      <Field label="Status" error={errors.status}>
        {(control) => (
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...control}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_NAMES).map(([status, name]) => (
                    <SelectItem key={status} value={status}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
    </FormDialog>
  );
}

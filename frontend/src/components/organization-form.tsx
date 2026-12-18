import { useId } from "react";
import { useForm } from "react-hook-form";

import { Field } from "@/components/field";
import { FormDialog } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { changed, required } from "@/lib/forms";
import { useOrganizations, useSave } from "@/lib/queries";
import type { Organization } from "@/lib/types";

type OrganizationFormProps = { organization?: Organization; onClose: () => void };

/** Adds an organization, or edits the one it's given. */
export function OrganizationForm({ organization, onClose }: OrganizationFormProps) {
  const save = useSave();
  const others = useOrganizations().data ?? [];
  const industries = new Set(others.flatMap(({ industry }) => industry ?? []));
  const listId = useId();
  const form = useForm({
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={organization ? "Edit organization" : "Add an organization"}
      action={organization ? "Save changes" : "Add organization"}
      form={form}
      onClose={onClose}
      save={async (values) => {
        if (organization) {
          await save("PATCH", `organizations/${organization.id}`, changed(organization, values));
          return "Changes saved";
        }
        await save("POST", "organizations", values);
        return `${values.name.trim()} added`;
      }}
    >
      <Field label="Name" error={errors.name} className="col-span-2">
        {(control) => (
          <Input
            {...control}
            {...form.register("name", { validate: required("Enter the organization's name.") })}
          />
        )}
      </Field>
      <Field label="Website" error={errors.website}>
        {(control) => (
          <Input {...control} placeholder="example.com" {...form.register("website")} />
        )}
      </Field>
      <Field label="Industry" error={errors.industry}>
        {(control) => <Input {...control} list={listId} {...form.register("industry")} />}
      </Field>
      <datalist id={listId}>
        {[...industries].sort().map((industry) => (
          <option key={industry} value={industry} />
        ))}
      </datalist>
      <Field label="Notes" error={errors.notes} className="col-span-2">
        {(control) => <Textarea {...control} {...form.register("notes")} />}
      </Field>
    </FormDialog>
  );
}

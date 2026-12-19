import { cn } from "cn";
import { PlusIcon } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/badges";
import { ContactForm } from "@/components/contact-form";
import { DeleteRecord } from "@/components/delete-dialog";
import { RecordLink } from "@/components/details";
import { PageHeading } from "@/components/page-title";
import { type Column, RecordTable } from "@/components/record-table";
import { SearchBox } from "@/components/search-box";
import { EmptyScreen, Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/lib/dialogs";
import { STATUS_NAMES } from "@/lib/format";
import { useContacts } from "@/lib/queries";
import { type Sort, useTableState } from "@/lib/table-state";
import type { Contact, Status } from "@/lib/types";

const STATUSES = Object.keys(STATUS_NAMES) as Status[];

const COLUMNS: Column<Contact>[] = [
  {
    id: "name",
    title: "Name",
    width: "w-[14%]",
    value: ({ name }) => name,
    cell: ({ id, name }) => (
      <Link to={`/contacts/${id}`} title={name} className="font-semibold hover:underline">
        {name}
      </Link>
    ),
  },
  {
    id: "job",
    title: "Job title",
    width: "w-[15%]",
    value: ({ job_title }) => job_title,
    cell: ({ job_title }) => job_title,
  },
  {
    id: "organization",
    title: "Organization",
    width: "w-[16%]",
    value: ({ organization_name }) => organization_name,
    cell: ({ organization_id, organization_name }) =>
      organization_id && (
        <RecordLink to={`/organizations/${organization_id}`} name={organization_name} />
      ),
  },
  {
    id: "email",
    title: "Email",
    width: "w-[29%]",
    value: ({ email }) => email,
    cell: ({ email }) =>
      email && (
        <a href={`mailto:${email}`} title={email} className="hover:underline">
          {email}
        </a>
      ),
  },
  {
    id: "phone",
    title: "Phone",
    width: "w-[13.5%]",
    value: ({ phone }) => phone,
    cell: ({ phone }) => <span className="num text-[14px]">{phone}</span>,
  },
  {
    id: "status",
    title: "Status",
    width: "w-[12.5%]",
    value: ({ status }) => STATUSES.indexOf(status),
    text: ({ status }) => STATUS_NAMES[status],
    cell: ({ status }) => <StatusBadge status={status} />,
  },
];
const COLUMN_IDS = COLUMNS.map(({ id }) => id);
const BY_NAME: Sort = { column: "name", descending: false };

export function ContactsPage() {
  const contacts = useContacts();
  const [state, change] = useTableState(COLUMN_IDS, BY_NAME);
  const { open, add, edit, remove, close } = useDialogs<Contact>();
  const withStatus = useMemo(
    () => contacts.data?.filter(({ status }) => !state.status || status === state.status) ?? [],
    [contacts.data, state.status],
  );
  const addButton = (
    <Button variant="main" onClick={add}>
      <PlusIcon />
      Add contact
    </Button>
  );

  return (
    <Loaded query={contacts}>
      {(everyone) => (
        <>
          <PageHeading title="Contacts" count={everyone.length}>
            {everyone.length > 0 && (
              <>
                <StatusFilter
                  contacts={everyone}
                  chosen={state.status}
                  onChoose={(status) => change({ status })}
                />
                <SearchBox
                  label="Search contacts"
                  value={state.search}
                  onChange={(search) => change({ search })}
                />
                {addButton}
              </>
            )}
          </PageHeading>
          {everyone.length > 0 ? (
            <RecordTable
              noun="contact"
              rows={withStatus}
              columns={COLUMNS}
              state={state}
              onChange={change}
              onEdit={edit}
              onDelete={remove}
            />
          ) : (
            <EmptyScreen title="No contacts yet" action={addButton}>
              The people you deal with will be listed here, from new leads to customers.
            </EmptyScreen>
          )}
          {open?.action === "add" && <ContactForm onClose={close} />}
          {open?.action === "edit" && <ContactForm contact={open.record} onClose={close} />}
          {open?.action === "delete" && (
            <DeleteRecord kind="contacts" record={open.record} onClose={close} />
          )}
        </>
      )}
    </Loaded>
  );
}

type StatusFilterProps = {
  contacts: Contact[];
  chosen: Status | null;
  onChoose: (status: Status | null) => void;
};

function StatusFilter({ contacts, chosen, onChoose }: StatusFilterProps) {
  const choices = [null, ...STATUSES].map((status) => ({
    status,
    name: status ? STATUS_NAMES[status] : "All",
    count: contacts.filter((contact) => !status || contact.status === status).length,
  }));
  return (
    <div role="group" aria-label="Filter by status" className="ml-5 flex gap-1">
      {choices.map(({ status, name, count }) => (
        <button
          key={name}
          type="button"
          aria-pressed={status === chosen}
          onClick={() => onChoose(status)}
          data-status={status ?? undefined}
          className={cn(
            "flex items-center gap-2 rounded-full px-3.5 py-2 font-medium transition-colors",
            status === chosen ? "bg-chosen text-on-chosen" : "hover:bg-panel",
          )}
        >
          {status && <span className="size-2.5 rounded-[3px] bg-(--c)" />}
          {name} <span className="num text-[14px] font-normal">{count}</span>
        </button>
      ))}
    </div>
  );
}

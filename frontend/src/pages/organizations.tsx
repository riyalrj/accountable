import { PlusIcon } from "lucide-react";
import { Link } from "react-router";

import { DeleteRecord } from "@/components/delete-dialog";
import { linkStyle } from "@/components/details";
import { OrganizationForm } from "@/components/organization-form";
import { PageHeading } from "@/components/page-title";
import { type Column, RecordTable } from "@/components/record-table";
import { SearchBox } from "@/components/search-box";
import { EmptyScreen, Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/lib/dialogs";
import { money, showWebsite } from "@/lib/format";
import { useOrganizations } from "@/lib/queries";
import { type Sort, useTableState } from "@/lib/table-state";
import type { Organization } from "@/lib/types";

const COLUMNS: Column<Organization>[] = [
  {
    id: "name",
    title: "Name",
    width: "w-[25%]",
    value: ({ name }) => name,
    cell: ({ id, name }) => (
      <Link to={`/organizations/${id}`} title={name} className="font-semibold hover:underline">
        {name}
      </Link>
    ),
  },
  {
    id: "website",
    title: "Website",
    width: "w-[23%]",
    value: ({ website }) => website && showWebsite(website),
    cell: ({ website }) =>
      website && (
        <a href={website} target="_blank" rel="noreferrer" className={linkStyle}>
          {showWebsite(website)}
        </a>
      ),
  },
  {
    id: "industry",
    title: "Industry",
    width: "w-[19%]",
    value: ({ industry }) => industry,
    cell: ({ industry }) => industry,
  },
  {
    id: "contacts",
    title: "Contacts",
    width: "w-[10%]",
    value: ({ contact_count }) => contact_count,
    cell: ({ contact_count }) => <span className="num">{contact_count}</span>,
    alignRight: true,
  },
  {
    id: "deals",
    title: "Open deals",
    width: "w-[11%]",
    value: ({ open_deal_count }) => open_deal_count,
    cell: ({ open_deal_count }) => <span className="num">{open_deal_count}</span>,
    alignRight: true,
  },
  {
    id: "value",
    title: "Open value",
    width: "w-[12%]",
    value: ({ open_value }) => open_value,
    text: ({ open_value }) => `${money(open_value)} ${open_value}`,
    cell: ({ open_value }) => <span className="num">{money(open_value)}</span>,
    alignRight: true,
  },
];
const COLUMN_IDS = COLUMNS.map(({ id }) => id);
const BY_NAME: Sort = { column: "name", descending: false };

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const [state, change] = useTableState(COLUMN_IDS, BY_NAME);
  const { open, add, edit, remove, close } = useDialogs<Organization>();
  const addButton = (
    <Button variant="main" onClick={add}>
      <PlusIcon />
      Add organization
    </Button>
  );

  return (
    <Loaded query={organizations}>
      {(rows) => (
        <>
          <PageHeading title="Organizations" count={rows.length}>
            {rows.length > 0 && (
              <>
                <SearchBox
                  label="Search organizations"
                  value={state.search}
                  onChange={(search) => change({ search })}
                />
                {addButton}
              </>
            )}
          </PageHeading>
          {rows.length > 0 ? (
            <RecordTable
              noun="organization"
              rows={rows}
              columns={COLUMNS}
              state={state}
              onChange={change}
              onEdit={edit}
              onDelete={remove}
            />
          ) : (
            <EmptyScreen title="No organizations yet" action={addButton}>
              The companies you do business with will be listed here, with their contacts and deals.
            </EmptyScreen>
          )}
          {open?.action === "add" && <OrganizationForm onClose={close} />}
          {open?.action === "edit" && (
            <OrganizationForm organization={open.record} onClose={close} />
          )}
          {open?.action === "delete" && (
            <DeleteRecord kind="organizations" record={open.record} onClose={close} />
          )}
        </>
      )}
    </Loaded>
  );
}

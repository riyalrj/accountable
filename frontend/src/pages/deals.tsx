import { PlusIcon } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";

import { CloseDate, StageBadge } from "@/components/badges";
import { DealForm } from "@/components/deal-form";
import { DeleteRecord } from "@/components/delete-dialog";
import { RecordLink } from "@/components/details";
import { FilledShape } from "@/components/filled-shape";
import { PageHeading } from "@/components/page-title";
import { type Column, RecordTable } from "@/components/record-table";
import { SearchBox } from "@/components/search-box";
import { EmptyScreen, Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { isLate, showDay } from "@/lib/dates";
import { useDialogs } from "@/lib/dialogs";
import { money } from "@/lib/format";
import { useDeals } from "@/lib/queries";
import { useStages } from "@/lib/stages";
import { useTableState } from "@/lib/table-state";
import type { Deal, Stage } from "@/lib/types";

const columnsFor = (stages: Stage[]): Column<Deal>[] => [
  {
    id: "name",
    title: "Name",
    width: "w-[18.5%]",
    value: ({ name }) => name,
    cell: ({ id, name }) => (
      <Link to={`/deals/${id}`} title={name} className="font-semibold hover:underline">
        {name}
      </Link>
    ),
  },
  {
    id: "organization",
    title: "Organization",
    width: "w-[17.5%]",
    value: ({ organization_name }) => organization_name,
    cell: ({ organization_id, organization_name }) =>
      organization_id && (
        <RecordLink to={`/organizations/${organization_id}`} name={organization_name} />
      ),
  },
  {
    id: "contact",
    title: "Main contact",
    width: "w-[14%]",
    value: ({ contact_name }) => contact_name,
    cell: ({ contact_id, contact_name }) =>
      contact_id && <RecordLink to={`/contacts/${contact_id}`} name={contact_name} />,
  },
  {
    id: "stage",
    title: "Stage",
    width: "w-[13.5%]",
    // Stages sort in pipeline order, not by name.
    value: (deal) => stages.findIndex(({ name }) => name === deal.stage),
    text: ({ stage }) => stage,
    cell: ({ stage }) => <StageBadge stage={stage} />,
  },
  {
    id: "value",
    title: "Value",
    width: "w-[12%]",
    value: ({ value }) => value,
    text: ({ value }) => `${money(value)} ${value}`,
    cell: ({ value }) => <span className="num font-semibold">{money(value)}</span>,
    alignRight: true,
  },
  {
    id: "probability",
    title: "Probability",
    width: "w-[10.5%]",
    value: ({ probability }) => probability,
    text: ({ probability }) => `${probability}%`,
    cell: ({ stage, probability }) => (
      <span className="inline-flex items-center gap-2 align-middle">
        <FilledShape stage={stage} percent={probability} className="size-5 rounded-[5px]" />
        <span className="num w-9">{probability}%</span>
      </span>
    ),
    alignRight: true,
  },
  {
    id: "close",
    title: "Close date",
    width: "w-[14%]",
    value: ({ close_date }) => close_date,
    text: (deal) =>
      deal.close_date ? `${isLate(deal) ? "Late " : ""}${showDay(deal.close_date)}` : "",
    cell: (deal) => <CloseDate deal={deal} />,
  },
];
const COLUMN_IDS = columnsFor([]).map(({ id }) => id);

export function DealsPage() {
  const deals = useDeals();
  const { stages } = useStages();
  const columns = useMemo(() => columnsFor(stages), [stages]);
  // At first they're in the order the backend sends them, which is newest first.
  const [state, change] = useTableState(COLUMN_IDS, null);
  const { open, add, edit, remove, close } = useDialogs<Deal>();
  const addButton = (
    <Button variant="main" onClick={add}>
      <PlusIcon />
      Add deal
    </Button>
  );

  return (
    <Loaded query={deals}>
      {(rows) => (
        <>
          <PageHeading title="Deals" count={rows.length}>
            {rows.length > 0 && (
              <>
                <SearchBox
                  label="Search deals"
                  value={state.search}
                  onChange={(search) => change({ search })}
                />
                {addButton}
              </>
            )}
          </PageHeading>
          {rows.length > 0 ? (
            <RecordTable
              noun="deal"
              rows={rows}
              columns={columns}
              state={state}
              onChange={change}
              onEdit={edit}
              onDelete={remove}
            />
          ) : (
            <EmptyScreen title="No deals yet" action={addButton}>
              Each possible sale will be listed here, with its stage, value and close date.
            </EmptyScreen>
          )}
          {open?.action === "add" && <DealForm onClose={close} />}
          {open?.action === "edit" && <DealForm deal={open.record} onClose={close} />}
          {open?.action === "delete" && (
            <DeleteRecord kind="deals" record={open.record} onClose={close} />
          )}
        </>
      )}
    </Loaded>
  );
}

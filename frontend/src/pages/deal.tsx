import { useNavigate, useParams } from "react-router";

import { AddedBy } from "@/components/added-by";
import { CloseDate, StageBadge } from "@/components/badges";
import { DealForm } from "@/components/deal-form";
import { DeleteRecord } from "@/components/delete-dialog";
import { Detail, Details, RecordButtons, RecordLink } from "@/components/details";
import { FilledShape } from "@/components/filled-shape";
import { PageHeading } from "@/components/page-title";
import { Panel } from "@/components/panel";
import { Loaded } from "@/components/states";
import { Timeline } from "@/components/timeline";
import { isClosed } from "@/lib/dates";
import { useDialogs } from "@/lib/dialogs";
import { total } from "@/lib/figures";
import { money } from "@/lib/format";
import { useDeal } from "@/lib/queries";
import type { Deal } from "@/lib/types";

export function DealPage() {
  const query = useDeal(useParams().id!);
  const { open, edit, remove, close } = useDialogs<Deal>();
  const navigate = useNavigate();

  return (
    <Loaded query={query}>
      {(deal) => (
        <>
          <PageHeading title={deal.name}>
            <StageBadge stage={deal.stage} />
            <RecordButtons
              name={deal.name}
              onEdit={() => edit(deal)}
              onDelete={() => remove(deal)}
            />
          </PageHeading>
          <div className="grid grid-cols-[400px_minmax(0,1fr)] items-start gap-[22px]">
            <Panel>
              <DealFigures deal={deal} />
              <Details>
                <Detail label={isClosed(deal.stage) ? "Closed on" : "Expected close date"}>
                  {deal.close_date && <CloseDate deal={deal} />}
                </Detail>
                <Detail label="Organization">
                  {deal.organization_id && (
                    <RecordLink
                      to={`/organizations/${deal.organization_id}`}
                      name={deal.organization_name}
                    />
                  )}
                </Detail>
                <Detail label="Main contact">
                  {deal.contact_id && (
                    <RecordLink to={`/contacts/${deal.contact_id}`} name={deal.contact_name} />
                  )}
                </Detail>
              </Details>
              <AddedBy record={deal} />
            </Panel>
            <Timeline of="deals" id={deal.id} />
          </div>
          {open?.action === "edit" && <DealForm deal={open.record} onClose={close} />}
          {open?.action === "delete" && (
            <DeleteRecord
              kind="deals"
              record={open.record}
              onClose={close}
              onDeleted={() => navigate("/deals", { replace: true })}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

/** The value, with the block from the dashboard: filled as far as the chance of winning */
function DealFigures({ deal }: { deal: Deal }) {
  return (
    <div className="mb-6 flex gap-5">
      <FilledShape
        stage={deal.stage}
        percent={deal.probability}
        className="h-[128px] w-[112px] rounded-[14px]"
      />
      <dl className="grid grid-cols-[max-content_1fr] content-between gap-x-6">
        <div className="col-span-2">
          <dt className="text-[14px] text-quiet">Value</dt>
          <dd className="num text-3xl leading-[1.2] font-semibold tracking-[-0.05em]">
            {money(deal.value)}
          </dd>
        </div>
        <div>
          <dt className="text-[14px] text-quiet">Probability</dt>
          <dd className="num text-lg font-semibold">{deal.probability}%</dd>
        </div>
        <div>
          <dt className="text-[14px] text-quiet">Expected</dt>
          <dd className="num text-lg font-semibold">{money(total([deal]).expected)}</dd>
        </div>
      </dl>
    </div>
  );
}

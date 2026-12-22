import { useNavigate, useParams } from "react-router";

import { AddedBy } from "@/components/added-by";
import { DeleteRecord } from "@/components/delete-dialog";
import { Detail, Details, linkStyle, RecordButtons } from "@/components/details";
import { OrganizationForm } from "@/components/organization-form";
import { PageHeading } from "@/components/page-title";
import { Panel } from "@/components/panel";
import { LinkedContacts, LinkedDeals } from "@/components/record-lists";
import { Loaded } from "@/components/states";
import { useDialogs } from "@/lib/dialogs";
import { money, showWebsite } from "@/lib/format";
import { useOrganization } from "@/lib/queries";
import type { Organization } from "@/lib/types";

export function OrganizationPage() {
  const query = useOrganization(useParams().id!);
  const { open, edit, remove, close } = useDialogs<Organization>();
  const navigate = useNavigate();

  return (
    <Loaded query={query}>
      {(organization) => (
        <>
          <PageHeading title={organization.name}>
            <RecordButtons
              name={organization.name}
              onEdit={() => edit(organization)}
              onDelete={() => remove(organization)}
            />
          </PageHeading>
          <div className="grid grid-cols-[360px_minmax(0,1fr)] items-start gap-[22px]">
            <Panel>
              <Details>
                <Detail label="Open value">
                  <span className="num text-4xl leading-[1.2] font-semibold tracking-[-0.05em]">
                    {money(organization.open_value)}
                  </span>
                </Detail>
                <Detail label="Website">
                  {organization.website && (
                    <a
                      href={organization.website}
                      target="_blank"
                      rel="noreferrer"
                      className={linkStyle}
                    >
                      {showWebsite(organization.website)}
                    </a>
                  )}
                </Detail>
                <Detail label="Industry">{organization.industry}</Detail>
                <Detail label="Notes">
                  {organization.notes && (
                    <span className="whitespace-pre-line">{organization.notes}</span>
                  )}
                </Detail>
              </Details>
              <AddedBy record={organization} />
            </Panel>
            <div className="grid min-w-0 gap-[22px]">
              <LinkedDeals
                deals={organization.deals}
                empty="Deals with this organization will appear here."
              />
              <LinkedContacts
                contacts={organization.contacts}
                empty="People who work for this organization will appear here."
              />
            </div>
          </div>
          {open?.action === "edit" && (
            <OrganizationForm organization={open.record} onClose={close} />
          )}
          {open?.action === "delete" && (
            <DeleteRecord
              kind="organizations"
              record={open.record}
              onClose={close}
              onDeleted={() => navigate("/organizations", { replace: true })}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

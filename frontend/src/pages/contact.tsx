import { useNavigate, useParams } from "react-router";

import { AddedBy } from "@/components/added-by";
import { StatusBadge } from "@/components/badges";
import { ContactForm } from "@/components/contact-form";
import { DeleteRecord } from "@/components/delete-dialog";
import { Detail, Details, linkStyle, RecordButtons, RecordLink } from "@/components/details";
import { PageHeading } from "@/components/page-title";
import { Panel } from "@/components/panel";
import { LinkedDeals } from "@/components/record-lists";
import { Loaded } from "@/components/states";
import { Timeline } from "@/components/timeline";
import { useDialogs } from "@/lib/dialogs";
import { useContact } from "@/lib/queries";
import type { Contact } from "@/lib/types";

export function ContactPage() {
  const query = useContact(useParams().id!);
  const { open, edit, remove, close } = useDialogs<Contact>();
  const navigate = useNavigate();

  return (
    <Loaded query={query}>
      {(contact) => (
        <>
          <PageHeading title={contact.name}>
            <StatusBadge status={contact.status} />
            <RecordButtons
              name={contact.name}
              onEdit={() => edit(contact)}
              onDelete={() => remove(contact)}
            />
          </PageHeading>
          <div className="grid grid-cols-[400px_minmax(0,1fr)] items-start gap-[22px]">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
              <Panel>
                <Details>
                  <Detail label="Job title">{contact.job_title}</Detail>
                  <Detail label="Organization">
                    {contact.organization_id && (
                      <RecordLink
                        to={`/organizations/${contact.organization_id}`}
                        name={contact.organization_name}
                      />
                    )}
                  </Detail>
                  <Detail label="Email">
                    {contact.email && (
                      <a href={`mailto:${contact.email}`} className={linkStyle}>
                        {contact.email}
                      </a>
                    )}
                  </Detail>
                  <Detail label="Phone">
                    {contact.phone && (
                      <a href={`tel:${contact.phone}`} className={`num ${linkStyle}`}>
                        {contact.phone}
                      </a>
                    )}
                  </Detail>
                </Details>
                <AddedBy record={contact} />
              </Panel>
              <LinkedDeals
                deals={contact.deals}
                narrow
                empty="Deals with this person as the main contact will appear here."
              />
            </div>
            <Timeline of="contacts" id={contact.id} />
          </div>
          {open?.action === "edit" && <ContactForm contact={open.record} onClose={close} />}
          {open?.action === "delete" && (
            <DeleteRecord
              kind="contacts"
              record={open.record}
              onClose={close}
              onDeleted={() => navigate("/contacts", { replace: true })}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

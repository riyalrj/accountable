/** The plain lists of linked records on a record's page. */

import { cn } from "cn";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { CloseDate, StageBadge, StatusBadge } from "@/components/badges";
import { FilledShape } from "@/components/filled-shape";
import { Panel } from "@/components/panel";
import { money } from "@/lib/format";
import type { Contact, Deal } from "@/lib/types";

type LinkedProps = { title: string; count: number; empty: string; children: ReactNode };

function Linked({ title, count, empty, children }: LinkedProps) {
  return (
    <Panel>
      <h2 className="text-lg">
        {title} <span className="num ml-1 text-[14px] font-normal text-quiet">{count}</span>
      </h2>
      {count === 0 ? (
        <p className="mt-3 text-quiet">{empty}</p>
      ) : (
        <ul className="mt-5 grid gap-4">{children}</ul>
      )}
    </Panel>
  );
}

type LinkedDealsProps = {
  deals: Deal[];
  empty: string;
  /** For a narrow column: the stage goes below the name, in place of the main contact */
  narrow?: boolean;
};

export function LinkedDeals({ deals, empty, narrow }: LinkedDealsProps) {
  return (
    <Linked title="Deals" count={deals.length} empty={empty}>
      {deals.map((deal) => (
        <li key={deal.id} className="flex items-center gap-3">
          <FilledShape
            stage={deal.stage}
            percent={deal.probability}
            className="h-[38px] w-9 rounded-[8px]"
          />
          <div className="mr-auto min-w-0">
            <Link to={`/deals/${deal.id}`} className="block truncate font-semibold hover:underline">
              {deal.name}
            </Link>
            <p className="truncate text-[14px] text-quiet">
              {narrow ? deal.stage : deal.contact_name}
            </p>
          </div>
          {!narrow && <StageBadge stage={deal.stage} />}
          <div className={cn("shrink-0 text-right", !narrow && "w-[150px]")}>
            <p className="num font-semibold">{money(deal.value)}</p>
            <p className="text-sm text-quiet">
              <CloseDate deal={deal} />
            </p>
          </div>
        </li>
      ))}
    </Linked>
  );
}

export function LinkedContacts({ contacts, empty }: { contacts: Contact[]; empty: string }) {
  return (
    <Linked title="Contacts" count={contacts.length} empty={empty}>
      {contacts.map((contact) => (
        <li key={contact.id} className="flex items-center gap-3">
          <div className="mr-auto min-w-0">
            <Link
              to={`/contacts/${contact.id}`}
              className="block truncate font-semibold hover:underline"
            >
              {contact.name}
            </Link>
            <p className="truncate text-[14px] text-quiet">{contact.job_title}</p>
          </div>
          <StatusBadge status={contact.status} />
        </li>
      ))}
    </Linked>
  );
}

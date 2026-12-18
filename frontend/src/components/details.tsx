import { Children, type ReactNode } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";

export const Details = ({ children }: { children: ReactNode }) => (
  <dl className="grid gap-4">{children}</dl>
);

/** One of a record's details, with a word for when it's blank */
export function Detail({ label, children }: { label: string; children?: ReactNode }) {
  const isBlank = Children.toArray(children).length === 0;
  return (
    <div className="min-w-0">
      <dt className="text-[14px] text-quiet">{label}</dt>
      <dd className="mt-0.5 break-words">
        {isBlank ? <span className="text-quiet">Not set</span> : children}
      </dd>
    </div>
  );
}

/** A link inside running text or details */
export const linkStyle = "font-medium text-green-ink underline-offset-[3px] hover:underline";

export function RecordLink({ to, name }: { to: string; name: string | null }) {
  return (
    <Link to={to} className={linkStyle}>
      {name}
    </Link>
  );
}

type RecordButtonsProps = { name: string; onEdit: () => void; onDelete: () => void };

export function RecordButtons({ name, onEdit, onDelete }: RecordButtonsProps) {
  return (
    <div className="ml-auto flex shrink-0 gap-2">
      <Button onClick={onEdit} aria-label={`Edit ${name}`}>
        Edit
      </Button>
      <Button onClick={onDelete} aria-label={`Delete ${name}`}>
        Delete
      </Button>
    </div>
  );
}

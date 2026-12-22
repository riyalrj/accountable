/** What the backend sends. Dates are like 2026-12-18, and times are in UTC, like 2026-12-18T14:30:12.000Z. */

export type StageName = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type Kind = "organizations" | "contacts" | "deals";

export type Stage = { name: StageName; probability: number; open: boolean };

export type Me = { name: string | null };

/** Who added a record and when, and who last changed it and when */
export type Who = {
  created_at: string;
  created_by_name: string;
  updated_at: string;
  updated_by_name: string;
};

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: StageName;
  value: number;
  probability: number;
  close_date: string | null;
  /** The card's place in its column on the board, counted from 0 at the top */
  position: number;
  created_at: string;
};

export type OrganizationPage = Organization & Who & { contacts: Contact[]; deals: Deal[] };
export type ContactPage = Contact & Who & { deals: Deal[]; activity_count: number };
export type DealPage = Deal & Who & { activity_count: number; stage_change_count: number };

export type Activity = {
  kind: "activity";
  id: number;
  type: ActivityType;
  description: string;
  at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  /** Who added it */
  by: string;
};

export type StageChange = {
  kind: "stage_change";
  id: number;
  from_stage: StageName;
  to_stage: StageName;
  at: string;
  deal_id: number;
  deal_name: string;
  /** Who made the move */
  by: string;
};

export type Entry = Activity | StageChange;

export type Moved = { deal: Deal; stage_change_id: number | null; new_customer: string | null };

export type Dashboard = {
  open_pipeline: { value: number; count: number };
  expected_revenue: number;
  /** The last 12 months, oldest first. A month is like 2026-12. */
  months: { month: string; revenue: number; deals: number }[];
  stages: { stage: StageName; value: number; expected: number }[];
  funnel: { stage: StageName; value: number }[];
  follow_ups: Activity[];
  recent: Entry[];
};

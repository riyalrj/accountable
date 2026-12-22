/** What the component tests share: a pretend backend, and records to fill it with. */

import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, type RouteObject, RouterProvider } from "react-router";
import { vi } from "vitest";

import { SignInGate } from "@/components/sign-in-gate";
import type { AppSettings } from "@/lib/app-settings";
import { createQueryClient } from "@/lib/queries";
import { StagesContext } from "@/lib/stages";
import type { Activity, Contact, Deal, Organization, Stage, StageChange } from "@/lib/types";

export const STAGES: Stage[] = [
  { name: "New", probability: 10, open: true },
  { name: "Qualified", probability: 25, open: true },
  { name: "Proposal", probability: 50, open: true },
  { name: "Negotiation", probability: 75, open: true },
  { name: "Won", probability: 100, open: false },
  { name: "Lost", probability: 0, open: false },
];

const CREATED = "2026-12-01T15:00:00.000Z";

/** Who added a record and when, and who last changed it: here nobody has since */
export const ADDED = {
  created_at: CREATED,
  created_by_name: "Alex Rivera",
  updated_at: CREATED,
  updated_by_name: "Alex Rivera",
};

export const organization = (values: Partial<Organization> = {}): Organization => ({
  id: 1,
  name: "Harbor Foods",
  website: "https://harborfoods.example",
  industry: "Food and drink",
  notes: null,
  created_at: CREATED,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...values,
});

export const contact = (values: Partial<Contact> = {}): Contact => ({
  id: 1,
  name: "Grace Okafor",
  email: "grace@example.com",
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  created_at: CREATED,
  ...values,
});

export const deal = (values: Partial<Deal> = {}): Deal => ({
  id: 1,
  name: "Till replacement",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "Proposal",
  value: 48000,
  probability: 60,
  close_date: "2026-12-29",
  position: 0,
  created_at: CREATED,
  ...values,
});

export const activity = (values: Partial<Activity> = {}): Activity => ({
  kind: "activity",
  id: 1,
  type: "call",
  description: "Asked for more time",
  at: "2026-12-16T15:00:12.000Z",
  follow_up_date: null,
  done: false,
  contact_id: null,
  contact_name: null,
  deal_id: 1,
  deal_name: "Till replacement",
  by: "Alex Rivera",
  ...values,
});

export const stageChange = (values: Partial<StageChange> = {}): StageChange => ({
  kind: "stage_change",
  id: 1,
  from_stage: "Proposal",
  to_stage: "Negotiation",
  at: "2026-12-15T15:00:00.000Z",
  deal_id: 1,
  deal_name: "Till replacement",
  by: "Jordan Lee",
  ...values,
});

export const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** The local app's settings, with its made-up teammates */
export const LOCAL_SETTINGS: AppSettings = {
  time_zone: "America/New_York",
  teammates: [
    { user_id: "made-up-alex", name: "Alex Rivera" },
    { user_id: "made-up-jordan", name: "Jordan Lee" },
    { user_id: "made-up-sam", name: "Sam Whitfield" },
    { user_id: "made-up-new", name: null },
  ],
};

type Sent = { method: string; address: string; body: unknown };
type Answers = Record<string, unknown>;

/**
 * Answers requests such as "GET deals" or "PATCH deals/1" with the value given for them. A function
 * is called with what was sent. Returns the list of changes sent, in order. The settings and the
 * signed-in person are answered too, unless a test gives its own.
 */
export function pretendBackend(answers: Answers) {
  const changes: Sent[] = [];
  const everything: Answers = {
    "GET /app-settings": LOCAL_SETTINGS,
    "GET me": { name: "Alex Rivera" },
    ...answers,
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const address = url.replace("/api/", "");
    const { method = "GET" } = init;
    const sent = { method, address, body: init.body && JSON.parse(String(init.body)) };
    if (method !== "GET") changes.push(sent);
    const found = everything[`${method} ${address}`];
    if (found === undefined) throw new Error(`Nothing prepared for ${method} ${address}`);
    const result = typeof found === "function" ? await found(sent) : found;
    return result instanceof Response ? result : answer(result);
  });
  return changes;
}

/** Opens an address in the app, or in the routes it's given, through the sign-in gate. */
export function open(address: string, routes: RouteObject[]) {
  const router = createMemoryRouter(routes, { initialEntries: [address] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SignInGate>
        <RouterProvider router={router} />
      </SignInGate>
    </QueryClientProvider>,
  );
  return router;
}

/**
 * Draws one component at once, with what the rest of the app gives it: stages, loading and links.
 * Alex Rivera is already signed in, so it doesn't wait for the sign-in gate.
 */
export function draw(content: ReactNode, address = "/") {
  const routes = [{ path: "*", element: <StagesContext value={STAGES}>{content}</StagesContext> }];
  const router = createMemoryRouter(routes, { initialEntries: [address] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

/** Stops the clock on December 18, 2026, at 9:32 in the morning in New York. */
export function stopClock(time = "2026-12-18T14:32:00.000Z") {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(time) });
}

const textOf = (element: HTMLElement) => element.textContent;

/** What each row of a table says, cell by cell, without its edit and delete buttons. */
export const tableRows = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell").slice(0, -1).map(textOf));

/** What a record's page says for each of its details: { Website: "Not set" } */
export function recordDetails() {
  const values = screen.getAllByRole("definition").map(textOf);
  const labels = screen.getAllByRole("term").map(textOf);
  return Object.fromEntries(labels.map((label, i) => [label, values[i]]));
}

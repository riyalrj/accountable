import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import { answer, deal, LOCAL_SETTINGS, open, pretendBackend, STAGES } from "@/test-utils";

afterEach(() => vi.useRealTimers());

const notRunning = () => new Response("", { status: 502 });

test("the current section is marked in the navigation", async () => {
  pretendBackend({ "GET stages": STAGES, "GET contacts": [] });
  open("/contacts", routes);
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Contacts" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("the date at the top changes at midnight, with the app left open", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-31T23:58:30") });
  pretendBackend({ "GET stages": STAGES, "GET contacts": [] });
  open("/contacts", routes);
  expect(await screen.findByText("Thursday, December 31, 2026")).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByText("Thursday, December 31, 2026")).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(90_000));
  expect(screen.getByText("Friday, January 1, 2027")).toBeVisible();
});

test("the date at the top is the team's, though the computer is on another day", async () => {
  // 9:32 in the evening of December 18 in New York is the afternoon of December 19 for the team.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T02:32:00.000Z") });
  pretendBackend({
    "GET /app-settings": { ...LOCAL_SETTINGS, time_zone: "Pacific/Kiritimati" },
    "GET stages": STAGES,
    "GET contacts": [],
  });
  open("/contacts", routes);
  expect(await screen.findByText("Saturday, December 19, 2026")).toBeVisible();
});

test("an unknown address says so and links to the dashboard", async () => {
  pretendBackend({ "GET stages": STAGES });
  open("/nothing-here", routes);
  expect(await screen.findByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});

test("a record that's gone says so", async () => {
  pretendBackend({
    "GET stages": STAGES,
    "GET deals/7": () => answer({ message: "This deal doesn't exist.", fields: {} }, 404),
  });
  open("/deals/7", routes);
  expect(await screen.findByRole("heading", { name: "This record doesn't exist" })).toBeVisible();
});

test("the app waits for the backend to start, then says it can't be reached", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  let running = false;
  pretendBackend({
    "GET stages": () => (running ? STAGES : notRunning()),
    "GET deals": [deal()],
  });
  open("/deals", routes);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  await act(() => vi.advanceTimersByTimeAsync(4000));
  expect(screen.getByRole("alert")).toHaveTextContent("can't be reached");
  expect(screen.getByRole("button", { name: "AR, menu for Alex Rivera" })).toBeVisible();

  running = true;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Till replacement" })).toBeVisible();
});

test("the app works with the computer offline, because the backend is on it", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  pretendBackend({ "GET stages": STAGES, "GET deals": [deal()] });
  open("/deals", routes);
  window.dispatchEvent(new Event("offline"));
  expect(await screen.findByRole("link", { name: "Till replacement" })).toBeVisible();
});

test("a problem in the backend is shown at once, with its message", async () => {
  const message = "Something went wrong. Try again.";
  pretendBackend({ "GET stages": STAGES, "GET deals": () => answer({ message, fields: {} }, 500) });
  open("/deals", routes);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(message));
});

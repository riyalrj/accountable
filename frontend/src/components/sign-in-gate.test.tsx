import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";

import { routes } from "@/app";
import { signOut } from "@/lib/session";
import { answer, deal, LOCAL_SETTINGS, open, pretendBackend, STAGES } from "@/test-utils";

afterEach(() => vi.useRealTimers());

const signedOutHere = () => localStorage.removeItem("accountable-teammate");

test("while the settings load, it says so", async () => {
  pretendBackend({ "GET /app-settings": () => new Promise(() => {}) });
  open("/deals", routes);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
});

test("signed out, the address opened shows the sign-in screen, then itself once signed in", async () => {
  signedOutHere();
  pretendBackend({ "GET stages": STAGES, "GET deals": [deal()] });
  const router = open("/deals", routes);
  expect(await screen.findByRole("heading", { name: "Choose a teammate" })).toBeVisible();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/deals");

  await userEvent.click(screen.getByRole("button", { name: /Jordan Lee/ }));
  expect(await screen.findByRole("link", { name: "Till replacement" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/deals");
});

test("someone who hasn't given their name is asked for it before anything else", async () => {
  localStorage.setItem("accountable-teammate", "made-up-new");
  const loads = vi.fn(() => STAGES);
  pretendBackend({ "GET me": { name: null }, "GET stages": loads });
  open("/", routes);
  expect(await screen.findByRole("heading", { name: "What's your name?" })).toBeVisible();
  expect(loads).not.toHaveBeenCalled();
});

test("someone with a name sees the app", async () => {
  pretendBackend({ "GET stages": STAGES, "GET contacts": [] });
  open("/contacts", routes);
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
});

test("if the settings can't be loaded, it says so, and can try again", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  let running = false;
  pretendBackend({
    "GET /app-settings": () => (running ? LOCAL_SETTINGS : new Response("", { status: 502 })),
    "GET stages": STAGES,
    "GET contacts": [],
  });
  open("/contacts", routes);
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(screen.getByRole("alert")).toHaveTextContent("can't be reached");

  running = true;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeVisible();
});

test("nothing loaded for one person is there for the next, and any message closes", async () => {
  pretendBackend({ "GET stages": STAGES, "GET deals": [deal({ name: "Alex's deal" })] });
  open("/deals", routes);
  expect(await screen.findByRole("link", { name: "Alex's deal" })).toBeVisible();
  const dismiss = vi.spyOn(toast, "dismiss");

  await act(() => signOut());
  expect(await screen.findByRole("heading", { name: "Choose a teammate" })).toBeVisible();
  expect(dismiss).toHaveBeenCalled();

  // Jordan's list takes a moment, and Alex's mustn't show while it loads.
  let answerDeals: (value: unknown) => void = () => {};
  pretendBackend({
    "GET stages": STAGES,
    "GET deals": () => new Promise((resolve) => (answerDeals = resolve)),
  });
  await userEvent.click(screen.getByRole("button", { name: /Jordan Lee/ }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Loading"));
  expect(screen.queryByText("Alex's deal")).not.toBeInTheDocument();
  answerDeals([deal({ name: "Jordan's deal" })]);
  expect(await screen.findByRole("link", { name: "Jordan's deal" })).toBeVisible();
});

test("if the backend refuses the sign-in, the sign-in screen shows (U5)", async () => {
  pretendBackend({
    "GET stages": STAGES,
    "GET deals": () => answer({ message: "Sign in to carry on.", fields: {} }, 401),
  });
  const router = open("/deals", routes);
  expect(await screen.findByRole("heading", { name: "Choose a teammate" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/deals");
});

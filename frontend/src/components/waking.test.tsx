import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Waking } from "@/components/waking";
import { request } from "@/lib/api";
import * as session from "@/lib/session";
import { answer } from "@/test-utils";

vi.mock("@/lib/session", async (original) => ({
  ...(await original<typeof session>()),
  isShared: vi.fn(() => true),
}));

const MESSAGE = "Accountable may be waking up. This can take about a minute.";
let answerNow: (response: Response) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(session.isShared).mockReturnValue(true);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>((resolve) => (answerNow = resolve))),
  );
  render(<Waking />);
});
afterEach(() => vi.useRealTimers());

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

test("a screen that's waited 5 seconds says the app may be waking up, until it's answered", async () => {
  const loaded = request("GET", "deals");
  await wait(4900);
  expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  await wait(200);
  expect(screen.getByRole("status")).toHaveTextContent(MESSAGE);
  answerNow(answer([]));
  await act(() => loaded);
  expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
});

test("a save that's waited 5 seconds says so too", async () => {
  const saved = request("POST", "deals", { name: "Van lease" });
  await wait(5100);
  expect(screen.getByRole("status")).toHaveTextContent(MESSAGE);
  answerNow(answer({ id: 1 }, 201));
  await act(() => saved);
  expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
});

test("the local app never says it", async () => {
  vi.mocked(session.isShared).mockReturnValue(false);
  void request("GET", "deals");
  await wait(10_000);
  expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
});

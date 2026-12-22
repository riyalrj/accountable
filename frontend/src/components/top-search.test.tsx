import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { TopSearch } from "@/components/top-search";
import { PAUSE, type Results } from "@/lib/search";
import { answer, draw, pretendBackend } from "@/test-utils";

const none = { total: 0, found: [] };

const contacts = ["Hari Harbor", "Harbor Lee", "Harbor Smith", "Lena Harbor", "Omar Harbor"];

const HARBOR: Results = {
  organizations: { total: 1, found: [{ id: 3, name: "Harbor Foods", industry: "Food and drink" }] },
  contacts: {
    total: 12,
    found: contacts.map((name, i) => ({
      id: 20 + i,
      name,
      job_title: i === 0 ? "Head chef" : null,
      organization_name: i === 0 ? "Harbor Foods" : null,
    })),
  },
  deals: {
    total: 1,
    found: [
      { id: 9, name: "Harbor van lease", stage: "Proposal", organization_name: "Harbor Foods" },
    ],
  },
};

const HARDWARE: Results = {
  organizations: { total: 1, found: [{ id: 4, name: "Hardware Hub", industry: null }] },
  contacts: none,
  deals: none,
};

const box = () =>
  screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const list = () => screen.queryByRole("listbox", { name: "Search results" });
const options = () => within(list()!).getAllByRole("option");
const picked = () => document.getElementById(box().getAttribute("aria-activedescendant")!);

/** The searches sent, by what was searched for */
function searches() {
  const fetch = vi.mocked(globalThis.fetch);
  return fetch.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.startsWith("/api/search"))
    .map((url) => new URL(url, "http://localhost").searchParams.get("q"));
}

let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
});
afterEach(() => {
  vi.useRealTimers();
});

const pause = () => act(() => vi.advanceTimersByTimeAsync(PAUSE));

/** Types into the box, then waits for typing to count as paused */
async function search(text: string) {
  await user.type(box(), text);
  await pause();
}

/** The pretend backend, with every request it's sent kept for `searches` */
function pretend(answers: Record<string, unknown>) {
  pretendBackend(answers);
  vi.spyOn(globalThis, "fetch");
}

test("results are grouped, with what tells each apart, up to 5 in each (F3, F4)", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  draw(<TopSearch />);
  await search("harbor");

  expect(await screen.findByRole("group", { name: "Organizations" })).toHaveTextContent(
    "Harbor FoodsFood and drink",
  );
  const people = screen.getByRole("group", { name: "Contacts, 5 of 12" });
  expect(
    within(people)
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual([
    "Hari HarborHead chef, Harbor Foods",
    "Harbor Lee",
    "Harbor Smith",
    "Lena Harbor",
    "Omar Harbor",
  ]);
  expect(screen.getByRole("group", { name: "Deals" })).toHaveTextContent(
    "Harbor van leaseHarbor FoodsProposal",
  );
  expect(screen.getByRole("status")).toHaveTextContent("14 results, 7 shown");
});

test("one search is sent, once typing pauses (F3)", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  draw(<TopSearch />);
  await user.type(box(), "harbor");
  expect(searches()).toEqual([]);
  await pause();
  await screen.findByRole("listbox", { name: "Search results" });
  expect(searches()).toEqual(["harbor"]);
});

test("spaces around what's typed aren't sent, and blank text sends nothing", async () => {
  pretend({ "GET search?q=har%20bor": HARBOR });
  draw(<TopSearch />);
  await search("   ");
  expect(list()).toBeNull();
  expect(searches()).toEqual([]);

  await search("har bor  ");
  await screen.findByRole("listbox", { name: "Search results" });
  expect(searches()).toEqual(["har bor"]);
});

test("an answer that arrives late doesn't replace a newer one", async () => {
  let answerHar: (results: Results) => void = () => {};
  pretend({
    "GET search?q=har": () => new Promise<Results>((resolve) => (answerHar = resolve)),
    "GET search?q=harbor": HARBOR,
  });
  draw(<TopSearch />);
  await search("har");
  await search("bor");
  expect(await screen.findByRole("option", { name: /^Harbor Foods/ })).toBeVisible();

  await act(async () => answerHar(HARDWARE));
  await act(() => vi.advanceTimersByTimeAsync(50));
  expect(screen.queryByRole("option", { name: /^Hardware Hub/ })).toBeNull();
  expect(screen.getByRole("option", { name: /^Harbor Foods/ })).toBeVisible();
});

test("when nothing matches, the list says so (F5)", async () => {
  pretend({ "GET search?q=zebra": { organizations: none, contacts: none, deals: none } });
  draw(<TopSearch />);
  await search("zebra");
  const ignore = "script, style, [role=status]";
  expect(await screen.findByText('Nothing is called "zebra".', { ignore })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent('Nothing is called "zebra".');
});

test("a search that can't be done says so, and can be tried again (F5)", async () => {
  let tries = 0;
  pretend({
    "GET search?q=harbor": () =>
      ++tries === 1 ? answer({ message: "Something went wrong.", fields: {} }, 500) : HARBOR,
  });
  draw(<TopSearch />);
  await search("harbor");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The search couldn't be doneSomething went wrong.",
  );
  expect(screen.queryByRole("status")).toBeNull();

  await user.keyboard("{Enter}");
  expect(await screen.findByRole("option", { name: /^Harbor Foods/ })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(tries).toBe(2);
});

test("when a search that worked fails the next time, its old count isn't read out", async () => {
  let tries = 0;
  pretend({
    "GET search?q=harbor": () =>
      ++tries === 1 ? HARBOR : answer({ message: "Something went wrong.", fields: {} }, 500),
  });
  draw(<TopSearch />);
  await search("harbor");
  expect(await screen.findByRole("status")).toHaveTextContent("14 results");

  await user.clear(box());
  await pause();
  await search("harbor");
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
  expect(screen.queryByRole("status")).toBeNull();
  expect(tries).toBe(2);
});

test("from the keyboard: the first result is picked, the arrows move, Enter opens it (F6)", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  const router = draw(<TopSearch />);
  await search("harbor");
  await screen.findByRole("listbox", { name: "Search results" });
  expect(box()).toHaveAttribute("aria-expanded", "true");
  expect(box()).toHaveAttribute("aria-controls", list()!.id);
  expect(picked()).toHaveTextContent("Harbor Foods");

  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(picked()).toHaveTextContent("Harbor Lee");
  await user.keyboard("{ArrowUp}");
  expect(picked()).toHaveTextContent("Hari Harbor");

  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/contacts/20");
  expect(box()).toHaveValue("");
  expect(list()).toBeNull();
  expect(box()).toHaveAttribute("aria-expanded", "false");
  expect(box()).toHaveFocus();
});

test("a new answer picks out its own first result", async () => {
  pretend({ "GET search?q=har": HARBOR, "GET search?q=hard": HARDWARE });
  draw(<TopSearch />);
  await search("har");
  await screen.findByRole("listbox", { name: "Search results" });
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(picked()).toHaveTextContent("Harbor Lee");

  await search("d");
  await screen.findByRole("option", { name: /^Hardware Hub/ });
  expect(picked()).toHaveTextContent("Hardware Hub");
});

test("until the answer for what's typed arrives, the old results stay but can't be picked", async () => {
  let answerHard: (results: Results) => void = () => {};
  pretend({
    "GET search?q=har": HARBOR,
    "GET search?q=hard": () => new Promise<Results>((resolve) => (answerHard = resolve)),
  });
  const router = draw(<TopSearch />);
  await search("har");
  await screen.findByRole("listbox", { name: "Search results" });
  expect(picked()).toHaveTextContent("Harbor Foods");

  await user.type(box(), "d");
  expect(options()).toHaveLength(7);
  expect(box()).not.toHaveAttribute("aria-activedescendant");
  expect(screen.queryByRole("status")).toBeNull();
  await user.keyboard("{ArrowDown}{Enter}");
  await user.click(screen.getByRole("option", { name: /^Harbor Lee/ }));
  expect(router.state.location.pathname).toBe("/");

  // The search for "hard" has gone, and its answer is still on its way.
  await pause();
  expect(searches()).toEqual(["har", "hard"]);
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/");

  await act(async () => answerHard(HARDWARE));
  expect(await screen.findByRole("option", { name: /^Hardware Hub/ })).toBeVisible();
  expect(picked()).toHaveTextContent("Hardware Hub");
  expect(screen.getByRole("status")).toHaveTextContent("1 result");
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/organizations/4");
});

test("once the box has been emptied, the last search's results don't come back", async () => {
  pretend({ "GET search?q=harbor": HARBOR, "GET search?q=grace": () => new Promise(() => {}) });
  const router = draw(<TopSearch />);
  await search("harbor");
  await user.click(await screen.findByRole("option", { name: /^Harbor van lease/ }));
  expect(router.state.location.pathname).toBe("/deals/9");

  await user.type(box(), "grace");
  expect(screen.queryAllByRole("option")).toEqual([]);
  expect(screen.getByText("Searching")).toBeVisible();
  await user.keyboard("{Enter}");
  await pause();
  expect(screen.queryAllByRole("option")).toEqual([]);
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/deals/9");
});

test("Escape closes the list and keeps the text, and the down arrow opens it again (F6)", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  draw(<TopSearch />);
  await search("harbor");
  await screen.findByRole("listbox", { name: "Search results" });

  await user.keyboard("{Escape}");
  expect(list()).toBeNull();
  expect(box()).toHaveValue("harbor");
  expect(box()).not.toHaveAttribute("aria-activedescendant");
  expect(screen.queryByRole("status")).toBeNull();

  await user.keyboard("{ArrowDown}");
  expect(options()).toHaveLength(7);
});

test("Home and End move along the text, and don't pick a result", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  draw(<TopSearch />);
  await search("harbor");
  await screen.findByRole("listbox", { name: "Search results" });

  await user.keyboard("{Home}");
  expect(picked()).toHaveTextContent("Harbor Foods");
  expect((box() as HTMLInputElement).selectionStart).toBe(0);
  await user.keyboard("{End}");
  expect(picked()).toHaveTextContent("Harbor Foods");
  expect((box() as HTMLInputElement).selectionStart).toBe(6);
});

test("clicking a result opens its page and empties the box (F4)", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  const router = draw(<TopSearch />);
  await search("harbor");
  await user.click(await screen.findByRole("option", { name: /^Harbor van lease/ }));
  expect(router.state.location.pathname).toBe("/deals/9");
  expect(box()).toHaveValue("");
  expect(list()).toBeNull();
});

test("clicking the box keeps the list open, and clicking elsewhere closes it", async () => {
  pretend({ "GET search?q=harbor": HARBOR });
  draw(
    <>
      <TopSearch />
      <p>Elsewhere</p>
    </>,
  );
  await search("harbor");
  await screen.findByRole("listbox", { name: "Search results" });

  await user.click(box());
  expect(list()).not.toBeNull();
  await user.click(screen.getByText("Elsewhere"));
  expect(list()).toBeNull();
  await user.click(box());
  expect(list()).not.toBeNull();
});

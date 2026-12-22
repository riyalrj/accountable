import type { APIRequestContext, Page } from "@playwright/test";

import {
  addOrganization,
  button,
  countSettingsLoads,
  expect,
  FAILED_REQUEST,
  heading,
  names,
  nextLoad,
  SIGNED_OUT,
  test,
} from "./app";
import { cards, dragOnto, save } from "./board";
import { PRETEND_PORT } from "./settings";

/** The built shared app, against the pretend Supabase, at the same address */
const SHARED = `http://localhost:${PRETEND_PORT}`;
const WRONG = "That email and password don't match.";

test.use({ baseURL: SHARED, storageState: SIGNED_OUT, expectedErrors: [FAILED_REQUEST] });

type Person = { email: string; password: string };

/** Someone added in Supabase's dashboard, with a password made as the test runs */
async function addPerson(request: APIRequestContext): Promise<Person> {
  const person = { email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  expect((await request.post(`${SHARED}/pretend/people`, { data: person })).ok()).toBe(true);
  return person;
}

/** The id of a deal, found by someone who has signed in and given their name */
async function dealId(request: APIRequestContext, name: string) {
  const someone = await addPerson(request);
  const signedIn = await request.post(`${SHARED}/auth/v1/token?grant_type=password`, {
    data: someone,
  });
  const headers = { Authorization: `Bearer ${(await signedIn.json()).access_token}` };
  await request.post(`${SHARED}/api/me`, { data: { name: "Sam Okoro" }, headers });
  const deals = await (await request.get(`${SHARED}/api/deals`, { headers })).json();
  return deals.find((deal: { name: string }) => deal.name === name).id as number;
}

async function signIn(page: Page, { email, password }: Person) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
}

/** Spoils the token the browser keeps, as if it had run out */
async function spoilToken(page: Page) {
  await page.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("accountable-sign-in")!);
    localStorage.setItem(
      "accountable-sign-in",
      JSON.stringify({ ...kept, access_token: "spoiled" }),
    );
  });
}

test("a link to a record asks for an email and password, then opens it (U2 to U4)", async ({
  page,
  request,
}) => {
  const id = await dealId(request, "Till replacement");
  const priya = await addPerson(request);
  await page.goto(`/deals/${id}`);
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(
    page.getByText(
      "No account, or forgotten your password? Ask whoever looks after Accountable for your team.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(0);

  await signIn(page, { ...priya, password: "not-the-password" });
  await expect(page.getByRole("alert")).toHaveText(WRONG);
  await expect(page.getByLabel("Email")).toHaveValue(priya.email);
  await signIn(page, { email: "nobody@example.com", password: priya.password });
  await expect(page.getByRole("alert")).toHaveText(WRONG);

  await signIn(page, priya);
  await page.getByLabel("Your name").fill("Priya Shah");
  await button(page, "Continue").click();
  await expect(heading(page)).toHaveText("Till replacement");
  expect(new URL(page.url()).pathname).toBe(`/deals/${id}`);

  // Refresh works on any address, and signing in lasts through it.
  for (const address of [`/deals/${id}`, "/pipeline", "/contacts?status=lead"]) {
    await page.goto(address);
    await expect(page.getByRole("navigation")).toBeVisible();
  }
});

test("a token that's run out is renewed, until the person is removed (U5)", async ({
  page,
  request,
}) => {
  const priya = await addPerson(request);
  await page.goto("/contacts");
  await signIn(page, priya);
  await page.getByLabel("Your name").fill("Priya Shah");
  await button(page, "Continue").click();
  await expect(heading(page)).toHaveText("Contacts");

  await spoilToken(page);
  await page.goto("/organizations");
  await expect(heading(page)).toHaveText("Organizations");

  // Removed in Supabase's dashboard: the token can't be renewed, so the sign-in screen shows.
  await request.post(`${SHARED}/pretend/remove`, { data: { email: priya.email } });
  await spoilToken(page);
  await page.goto("/deals");
  await expect(page.getByLabel("Email")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/deals");
  await signIn(page, priya);
  await expect(page.getByRole("alert")).toHaveText(WRONG);
});

test("saves load the page again, but set up the sign-in only once", async ({ page, request }) => {
  const settingsLoads = countSettingsLoads(page);
  const priya = await addPerson(request);
  await page.goto("/organizations");
  await signIn(page, priya);
  await page.getByLabel("Your name").fill("Priya Shah");
  await button(page, "Continue").click();
  await expect(names(page).first()).toBeVisible();

  // A save, then a move on the board, each load what's on screen again. Loading the settings with
  // it would make another sign-in client, which auth-js warns about in the console.
  await addOrganization(page, "Marigold Books");
  await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
  await expect(cards(page, "Negotiation")).not.toHaveCount(0);
  const reloaded = nextLoad(page, "/api/deals");
  await save(page, () => dragOnto(page, "Payroll setup", "Fleet tracking"));
  await reloaded;
  expect(settingsLoads()).toBe(1);
});

test("too many tries says so", async ({ page, request }) => {
  const priya = await addPerson(request);
  await request.post(`${SHARED}/pretend/too-many`, { data: { on: true } });
  try {
    await page.goto("/");
    await signIn(page, priya);
    await expect(page.getByRole("alert")).toHaveText(
      "There have been too many tries. Wait a few minutes, then try again.",
    );
  } finally {
    await request.post(`${SHARED}/pretend/reset`);
  }
});

test("the shared app refuses the local app's teammates", async ({ request }) => {
  const answer = await request.get(`${SHARED}/api/deals`, {
    headers: { Authorization: "Bearer made-up-alex" },
  });
  expect(answer.status()).toBe(401);
  const settings = await (await request.get(`${SHARED}/app-settings`)).json();
  expect(settings.teammates).toBeUndefined();
  expect(settings.supabase.key).toBe("sb_publishable_pretend");
});

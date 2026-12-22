/** Signing in, renewing and signing out, with the real auth-js and a pretend Supabase. */

import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type * as Session from "@/lib/session";
import { answer, LOCAL_SETTINGS } from "@/test-utils";

const PROJECT = "https://ourproject.supabase.co";
const SHARED = { time_zone: "Asia/Kolkata", supabase: { url: PROJECT, key: "sb_publishable_x" } };
const PRIYA = "6f1c2c48-8f4e-4c0e-9d5b-3f7c1a2b9e10";
const EMAIL = "priya@example.com";
const PASSWORD = crypto.randomUUID();

type Supabase = { down: boolean; tooMany: boolean; refuseRenewal: boolean; calls: string[] };
let supabase: Supabase;
let session: typeof Session;

const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "");

function signedIn() {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: PRIYA, aud: "authenticated", role: "authenticated", exp: now + 3600 };
  return answer({
    access_token: `${part({ alg: "ES256", kid: "k" })}.${part(claims)}.signature`,
    token_type: "bearer",
    expires_in: 3600,
    refresh_token: crypto.randomUUID(),
    user: { id: PRIYA, aud: "authenticated", role: "authenticated", email: EMAIL },
  });
}

const refused = (status: number, code: string) =>
  answer({ code, error_code: code, msg: code }, status);

/** Answers what auth-js asks Supabase */
async function pretendSupabase(url: string, init: RequestInit = {}) {
  const address = new URL(url);
  supabase.calls.push(`${init.method ?? "GET"} ${address.pathname}${address.search}`);
  if (supabase.down) throw new TypeError("Failed to fetch");
  const grant = address.searchParams.get("grant_type");
  if (address.pathname === "/auth/v1/token" && grant === "password") {
    if (supabase.tooMany) return refused(429, "over_request_rate_limit");
    const { email, password } = JSON.parse(String(init.body));
    return email === EMAIL && password === PASSWORD
      ? signedIn()
      : refused(400, "invalid_credentials");
  }
  if (address.pathname === "/auth/v1/token" && grant === "refresh_token") {
    return supabase.refuseRenewal ? refused(400, "refresh_token_not_found") : signedIn();
  }
  if (address.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
  throw new Error(`Nothing prepared for ${url}`);
}

beforeEach(async () => {
  supabase = { down: false, tooMany: false, refuseRenewal: false, calls: [] };
  vi.stubGlobal("fetch", vi.fn(pretendSupabase));
  localStorage.clear();
  // Each test starts with nobody signed in, as when the app opens
  vi.resetModules();
  session = await import("@/lib/session");
});

afterEach(async () => {
  // Stops auth-js renewing in the background once the test is over
  await session.signOut();
});

async function onTheSharedApp() {
  await session.setUp(SHARED);
  expect(session.signedIn()).toBeNull();
  expect(session.isShared()).toBe(true);
}

test("signing in gives the person and their token, and nothing is sent to our backend", async () => {
  await onTheSharedApp();
  expect(await session.signInWithPassword(` ${EMAIL} `, PASSWORD)).toBeNull();
  expect(session.signedIn()).toBe(PRIYA);
  expect(await session.token()).toMatch(/^eyJ/);
  expect(supabase.calls).toEqual(["POST /auth/v1/token?grant_type=password"]);
});

test("a wrong password, or email, says only that they don't match", async () => {
  await onTheSharedApp();
  expect(await session.signInWithPassword(EMAIL, "wrong")).toBe(
    "That email and password don't match.",
  );
  expect(await session.signInWithPassword("someone@example.com", PASSWORD)).toBe(
    "That email and password don't match.",
  );
  expect(session.signedIn()).toBeNull();
});

test("too many tries says so", async () => {
  await onTheSharedApp();
  supabase.tooMany = true;
  expect(await session.signInWithPassword(EMAIL, PASSWORD)).toBe(
    "There have been too many tries. Wait a few minutes, then try again.",
  );
});

test("with no connection, it says sign-in can't be reached", async () => {
  await onTheSharedApp();
  supabase.down = true;
  expect(await session.signInWithPassword(EMAIL, PASSWORD)).toBe(
    "Sign-in can't be reached. Check your internet connection, then try again.",
  );
});

test("signing in lasts through a refresh", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  vi.resetModules();
  const afterRefresh = await import("@/lib/session");
  await afterRefresh.setUp(SHARED);
  expect(afterRefresh.signedIn()).toBe(PRIYA);
  session = afterRefresh;
});

test("setting up again keeps the one client, so the sign-in is renewed only once", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  // auth-js warns about each client after the first that keeps the sign-in in the same place
  const warnings = vi.spyOn(console, "warn");
  await session.setUp(SHARED);
  expect(warnings).not.toHaveBeenCalled();
  expect(session.signedIn()).toBe(PRIYA);
  warnings.mockRestore();
});

test("a renewal gives a new token", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  expect(await session.renew()).toBe("renewed");
  expect(session.signedIn()).toBe(PRIYA);
});

test("a renewal that fails for lack of a connection keeps you signed in", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  supabase.down = true;
  const renewal = session.renew();
  // auth-js tries again by itself for a while
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await renewal).toBe("offline");
  expect(session.signedIn()).toBe(PRIYA);
  supabase.down = false;
  vi.useRealTimers();
});

test("a renewal Supabase refuses signs you out, though the token hasn't run out", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  supabase.refuseRenewal = true;
  expect(await session.renew()).toBe("refused");
  expect(session.signedIn()).toBeNull();
  expect(await session.token()).toBeNull();
  expect(localStorage.getItem("accountable-sign-in")).toBeNull();
});

test("signing out works offline", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  supabase.down = true;
  await session.signOut();
  expect(session.signedIn()).toBeNull();
  expect(localStorage.getItem("accountable-sign-in")).toBeNull();
  supabase.down = false;
});

test("signing out only signs out this browser", async () => {
  await onTheSharedApp();
  await session.signInWithPassword(EMAIL, PASSWORD);
  await session.signOut();
  expect(supabase.calls.at(-1)).toBe("POST /auth/v1/logout?scope=local");
});

test("signing in and out in another tab reaches this one", async () => {
  await onTheSharedApp();
  const changes = vi.fn();
  session.subscribe(changes);
  const otherTab = () =>
    window.dispatchEvent(new StorageEvent("storage", { key: "accountable-sign-in" }));

  // The other tab signs in, which auth-js keeps in local storage
  const thisTab = session;
  vi.resetModules();
  const other = await import("@/lib/session");
  await other.setUp(SHARED);
  await other.signInWithPassword(EMAIL, PASSWORD);
  otherTab();
  await vi.waitFor(() => expect(thisTab.signedIn()).toBe(PRIYA));

  await other.signOut();
  otherTab();
  expect(thisTab.signedIn()).toBeNull();
  expect(changes).toHaveBeenCalledTimes(2);
});

test("on the local app, a teammate is chosen with no password, and their id is the token", async () => {
  await session.setUp(LOCAL_SETTINGS);
  expect(session.isShared()).toBe(false);
  expect(session.signedIn()).toBeNull();
  session.chooseTeammate("made-up-jordan");
  expect(session.signedIn()).toBe("made-up-jordan");
  expect(await session.token()).toBe("made-up-jordan");
  expect(supabase.calls).toEqual([]);
});

test("on the local app, the choice lasts through a refresh, unless the teammate isn't on the list", async () => {
  localStorage.setItem("accountable-teammate", "made-up-sam");
  await session.setUp(LOCAL_SETTINGS);
  expect(session.signedIn()).toBe("made-up-sam");
  localStorage.setItem("accountable-teammate", "someone-else");
  await session.setUp(LOCAL_SETTINGS);
  expect(session.signedIn()).toBeNull();
});

test("on the local app, signing out reaches the other tabs, and a refused token signs out", async () => {
  await session.setUp(LOCAL_SETTINGS);
  session.chooseTeammate("made-up-alex");
  localStorage.removeItem("accountable-teammate");
  window.dispatchEvent(new StorageEvent("storage", { key: "accountable-teammate" }));
  expect(session.signedIn()).toBeNull();

  session.chooseTeammate("made-up-alex");
  expect(await session.renew()).toBe("refused");
  expect(session.signedIn()).toBeNull();
});

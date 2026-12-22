import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ApiError, isMissing, isWaitingLong, load, request, Unreachable } from "@/lib/api";
import * as session from "@/lib/session";
import { answer } from "@/test-utils";

// A sign-in whose token changes each time it's renewed
vi.mock("@/lib/session", () => {
  let renewals = 0;
  return {
    isShared: vi.fn(() => false),
    token: vi.fn(async () => `token-${renewals}`),
    renew: vi.fn(async () => {
      renewals += 1;
      return "renewed";
    }),
    signOut: vi.fn(async () => {}),
    reset: () => {
      renewals = 0;
    },
  };
});

beforeEach(() => {
  (session as unknown as { reset: () => void }).reset();
  vi.mocked(session.isShared).mockReturnValue(false);
});
afterEach(() => vi.useRealTimers());

const backendSays = (...responses: (() => Response | Promise<Response>)[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => (responses.length > 1 ? responses.shift()! : responses[0])()),
  );

const failure = () => request("GET", "deals/1").catch((error: unknown) => error);
const nobodySignedIn = () => answer({ message: "Sign in to carry on.", fields: {} }, 401);
const tokensSent = () =>
  vi.mocked(fetch).mock.calls.map(([, init]) => new Headers(init?.headers).get("Authorization"));

test("a change is sent as JSON with the sign-in token, and the answer comes back", async () => {
  backendSays(() => answer({ id: 1 }));
  expect(await request("PATCH", "deals/1", { value: 5 })).toEqual({ id: 1 });
  expect(fetch).toHaveBeenCalledWith("/api/deals/1", {
    method: "PATCH",
    headers: { Authorization: "Bearer token-0", "Content-Type": "application/json" },
    body: '{"value":5}',
  });
});

test("a load sends the token too", async () => {
  backendSays(() => answer([]));
  await request("GET", "deals");
  expect(tokensSent()).toEqual(["Bearer token-0"]);
});

test("with nobody signed in, no token is sent", async () => {
  vi.mocked(session.token).mockResolvedValueOnce(null);
  backendSays(() => answer([]));
  await request("GET", "deals");
  expect(tokensSent()).toEqual([null]);
});

test("after a 401 the sign-in is renewed and the request sent once more", async () => {
  backendSays(nobodySignedIn, () => answer({ id: 1 }));
  expect(await request("POST", "deals", { name: "Van lease" })).toEqual({ id: 1 });
  expect(tokensSent()).toEqual(["Bearer token-0", "Bearer token-1"]);
  expect(session.renew).toHaveBeenCalledOnce();
  expect(session.signOut).not.toHaveBeenCalled();
});

test("a second 401 signs out, and it's only tried once more", async () => {
  backendSays(nobodySignedIn);
  const error = await failure();
  expect(error).toMatchObject({ status: 401, message: "Sign in to carry on." });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(session.renew).toHaveBeenCalledOnce();
  expect(session.signOut).toHaveBeenCalledOnce();
});

test("if Supabase refuses to renew, it isn't sent again", async () => {
  vi.mocked(session.renew).mockResolvedValueOnce("refused");
  backendSays(nobodySignedIn);
  expect(await failure()).toMatchObject({ status: 401 });
  expect(fetch).toHaveBeenCalledOnce();
});

test("if the renewal can't reach Supabase, it can't be reached, and nobody is signed out", async () => {
  vi.mocked(session.renew).mockResolvedValueOnce("offline");
  backendSays(nobodySignedIn);
  expect(await failure()).toBeInstanceOf(Unreachable);
  expect(session.signOut).not.toHaveBeenCalled();
});

test("a 403 isn't a reason to renew", async () => {
  backendSays(() => answer({ message: "Give your name before carrying on.", fields: {} }, 403));
  expect(await failure()).toMatchObject({ status: 403 });
  expect(session.renew).not.toHaveBeenCalled();
});

test("a delete has no answer to read", async () => {
  backendSays(() => new Response(null, { status: 204 }));
  expect(await request("DELETE", "deals/1")).toBeUndefined();
});

test("wrong values come with a message for each field", async () => {
  backendSays(() =>
    answer({ message: "Check the highlighted fields.", fields: { name: "Enter a name." } }, 422),
  );
  const error = await failure();
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 422, fields: { name: "Enter a name." } });
  expect(isMissing(error)).toBe(false);
});

test("a missing record can be told from other failures", async () => {
  backendSays(() => answer({ message: "This deal doesn't exist.", fields: {} }, 404));
  expect(isMissing(await failure())).toBe(true);
});

test("a refused Undo gives its reason", async () => {
  const message = "This can't be undone, because the deal has moved since.";
  backendSays(() => answer({ message, fields: {} }, 409));
  expect(await failure()).toMatchObject({ status: 409, message });
});

test.each([
  ["nothing answers", () => Promise.reject(new TypeError("Failed to fetch"))],
  ["Vite answers for it", () => new Response("", { status: 502 })],
  ["Vite sends the page", () => new Response("<!doctype html>", { status: 200 })],
  [
    "the answer is cut short",
    () => new Response('{"id":', { headers: { "Content-Type": "application/json" } }),
  ],
])("the backend can't be reached if %s", async (_, response) => {
  vi.useFakeTimers();
  backendSays(response);
  const error = failure();
  await vi.advanceTimersByTimeAsync(5000);
  expect(await error).toBeInstanceOf(Unreachable);
  expect(isMissing(await error)).toBe(false);
});

test("the local app says to check it's still running, and the shared app the connection", () => {
  expect(new Unreachable().message).toContain("still running in the window");
  vi.mocked(session.isShared).mockReturnValue(true);
  expect(new Unreachable().message).toBe(
    "Accountable can't be reached. Check your internet connection, then try again.",
  );
});

test("a load keeps trying for about 5 seconds on the local app, while nothing answers", async () => {
  vi.useFakeTimers();
  let tries = 0;
  backendSays(() => {
    tries += 1;
    return tries < 8 ? new Response("", { status: 502 }) : answer([]);
  });
  const loaded = request("GET", "deals");
  await vi.advanceTimersByTimeAsync(4000);
  expect(await loaded).toEqual([]);
  expect(tries).toBe(8);
});

test("a load keeps trying for 90 seconds on the shared app, as it may be waking up", async () => {
  vi.useFakeTimers();
  vi.mocked(session.isShared).mockReturnValue(true);
  backendSays(() => new Response("<p>Waking up</p>", { status: 503 }));
  const settings = load("/app-settings").catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetch).toHaveBeenCalledTimes(61);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await settings).toBeInstanceOf(Unreachable);
  expect(fetch).toHaveBeenCalledTimes(90);
});

test("a save is never sent again by itself, because it might have worked", async () => {
  vi.useFakeTimers();
  backendSays(() => Promise.reject(new TypeError("Failed to fetch")));
  const saved = request("POST", "deals", { name: "Van lease" }).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await saved).toBeInstanceOf(Unreachable);
  expect(fetch).toHaveBeenCalledOnce();
});

test("a request that's waited 5 seconds, with all its tries, counts as a long wait", async () => {
  vi.useFakeTimers();
  vi.mocked(session.isShared).mockReturnValue(true);
  let answerNow: (response: Response) => void = () => {};
  backendSays(
    () => new Response("", { status: 502 }),
    () => new Promise<Response>((resolve) => (answerNow = resolve)),
  );
  const loaded = request("GET", "deals");
  await vi.advanceTimersByTimeAsync(4900);
  expect(isWaitingLong()).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(isWaitingLong()).toBe(true);
  answerNow(answer([]));
  await loaded;
  expect(isWaitingLong()).toBe(false);
});

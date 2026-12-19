import { expect, test, vi } from "vitest";

import { ApiError, isMissing, request, Unreachable } from "@/lib/api";
import { answer } from "@/test-utils";

const backendSays = (response: () => Response | Promise<Response>) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response()),
  );

const failure = () => request("GET", "deals/1").catch((error: unknown) => error);

test("a change is sent as JSON, and the answer comes back", async () => {
  backendSays(() => answer({ id: 1 }));
  expect(await request("PATCH", "deals/1", { value: 5 })).toEqual({ id: 1 });
  expect(fetch).toHaveBeenCalledWith("/api/deals/1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: '{"value":5}',
  });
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
  backendSays(response);
  const error = await failure();
  expect(error).toBeInstanceOf(Unreachable);
  expect(isMissing(error)).toBe(false);
});

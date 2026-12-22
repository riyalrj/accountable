/** Requests to the backend, and the ways they can fail. */

import * as session from "@/lib/session";

/** The backend answered, and said no. `fields` has a message for each value that was wrong. */
export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** The backend didn't answer. */
export class Unreachable extends Error {
  constructor() {
    super(
      session.isShared()
        ? "Accountable can't be reached. Check your internet connection, then try again."
        : "Accountable can't be reached. Check that it's still running in the window where you started it, then try again.",
    );
  }
}

export type Method = "GET" | "POST" | "PATCH" | "DELETE";

/**
 * How long loading keeps trying when nothing answers. The local app may still be starting, and the
 * shared app may be waking up, which can take about a minute. A save is never sent again by itself,
 * because it might have worked.
 */
const PATIENCE = { local: { tries: 10, every: 500 }, shared: { tries: 90, every: 1000 } };

/** After this long, the shared app says it may be waking up (R5). */
export const WAKING_AFTER = 5000;

let slowRequests = 0;
const waitListeners = new Set<() => void>();

function changeSlowRequests(by: number) {
  slowRequests += by;
  for (const listener of waitListeners) listener();
}

export function subscribeToWaits(listener: () => void) {
  waitListeners.add(listener);
  return () => void waitListeners.delete(listener);
}

/** Whether a request, or a load and its tries, has waited for an answer for 5 seconds */
export const isWaitingLong = () => slowRequests > 0;

/** Counts how long an answer takes, all its tries together. */
async function timed<T>(work: () => Promise<T>): Promise<T> {
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    changeSlowRequests(1);
  }, WAKING_AFTER);
  try {
    return await work();
  } finally {
    clearTimeout(timer);
    if (slow) changeSlowRequests(-1);
  }
}

/** Sends one request, and reads its answer. */
async function once<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Unreachable();
  }
  if (response.status === 204) return undefined as T;

  // Every answer from the backend is JSON. When it's stopped, Vite answers in its place, in plain
  // text, and Render may answer with a page of its own while the app wakes up.
  const isJson = response.headers.get("Content-Type")?.includes("application/json");
  const answer = isJson ? await response.json().catch(() => undefined) : undefined;
  if (answer === undefined) throw new Unreachable();
  if (!response.ok) throw new ApiError(response.status, answer.message, answer.fields);
  return answer as T;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends a request, and if it's a load and nothing answers, tries again for a while. */
async function patiently<T>(url: string, init: RequestInit): Promise<T> {
  const { tries, every } = PATIENCE[session.isShared() ? "shared" : "local"];
  for (let tried = 1; ; tried++) {
    try {
      return await once<T>(url, init);
    } catch (error) {
      const isLoad = (init.method ?? "GET") === "GET";
      if (!(error instanceof Unreachable && isLoad && tried < tries)) throw error;
      await pause(every);
    }
  }
}

/** Loads something that's needed before signing in, such as /app-settings. */
export const load = <T>(url: string) => timed(() => patiently<T>(url, {}));

async function withToken<T>(method: Method, address: string, body: unknown): Promise<T> {
  const token = await session.token();
  return patiently<T>(`/api/${address}`, {
    method,
    headers: {
      ...(token !== null && { Authorization: `Bearer ${token}` }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const signedOut = (error: unknown) => error instanceof ApiError && error.status === 401;

/**
 * A request under /api, with the sign-in token. If the backend says nobody's signed in, the
 * sign-in is renewed and the request sent once more, which is safe for a save too, because the
 * backend refused it before doing anything. If that doesn't work, this browser signs out.
 */
export function request<T>(method: Method, address: string, body?: unknown): Promise<T> {
  return timed(async () => {
    try {
      return await withToken<T>(method, address, body);
    } catch (error) {
      if (!signedOut(error)) throw error;
      const renewal = await session.renew();
      if (renewal === "offline") throw new Unreachable();
      if (renewal === "refused") throw error;
    }
    try {
      return await withToken<T>(method, address, body);
    } catch (again) {
      if (signedOut(again)) await session.signOut();
      throw again;
    }
  });
}

export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

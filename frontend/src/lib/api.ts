/** Requests to the backend, and the two ways they can fail. */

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
      "Accountable can't be reached. Check that it's still running in the window where you started it, then try again.",
    );
  }
}

export type Method = "GET" | "POST" | "PATCH" | "DELETE";

export async function request<T>(method: Method, address: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${address}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Unreachable();
  }
  if (response.status === 204) return undefined as T;

  // Every answer from the backend is JSON. When it's stopped, Vite answers in its place, in plain text.
  const isJson = response.headers.get("Content-Type")?.includes("application/json");
  const answer = isJson ? await response.json().catch(() => undefined) : undefined;
  if (answer === undefined) throw new Unreachable();
  if (!response.ok) throw new ApiError(response.status, answer.message, answer.fields);
  return answer as T;
}

export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

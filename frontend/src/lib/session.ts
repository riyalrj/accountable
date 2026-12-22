/**
 * Who's signed in, in this browser. On the shared app it's Supabase's sign-in, which auth-js keeps
 * in local storage and renews before it runs out. On the local app it's the teammate chosen from the
 * list, whose id goes in place of a token.
 *
 * Every tab hears when another one signs in or out, through local storage.
 */

import { GoTrueClient, isAuthRetryableFetchError } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";

import type { AppSettings } from "@/lib/app-settings";

const TEAMMATE = "accountable-teammate";
const SIGN_IN = "accountable-sign-in";

/** The built app is only ever the shared one. The local app runs on Vite's server. */
const BUILT = import.meta.env.MODE === "production";

let client: GoTrueClient | null = null;
let local: Set<string> | null = null;
/** The signed-in person's id, null for nobody, and undefined until it's known */
let userId: string | null | undefined;
const listeners = new Set<() => void>();

function becomes(next: string | null) {
  if (next === userId) return;
  userId = next;
  for (const listener of listeners) listener();
}

/** Whether this is the shared app, which says what to check when it can't be reached */
export const isShared = () => (local === null && client === null ? BUILT : client !== null);

/** Reads who's signed in. Until then, nobody is. */
export async function setUp(settings: AppSettings) {
  if (settings.supabase) {
    local = null;
    // One client for as long as the page is open. Each one has its own timer and renews the
    // sign-in by itself, so a second one would renew it twice.
    client ??= signInClient(settings.supabase);
    const { data } = await client.getSession();
    becomes(data.session?.user.id ?? null);
  } else {
    client = null;
    local = new Set((settings.teammates ?? []).map((teammate) => teammate.user_id));
    becomes(chosenTeammate());
  }
}

function signInClient(supabase: NonNullable<AppSettings["supabase"]>) {
  const made = new GoTrueClient({
    url: `${supabase.url}/auth/v1`,
    headers: { apikey: supabase.key },
    storageKey: SIGN_IN,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  });
  made.onAuthStateChange((_, session) => becomes(session?.user.id ?? null));
  return made;
}

function chosenTeammate(): string | null {
  const chosen = readStorage(TEAMMATE);
  return chosen !== null && local?.has(chosen) ? chosen : null;
}

/** Another tab signed in or out. */
function heard(event: StorageEvent) {
  if (event.key !== null && event.key !== TEAMMATE && event.key !== SIGN_IN) return;
  if (local) becomes(chosenTeammate());
  else if (client && event.key !== TEAMMATE) {
    if (readStorage(SIGN_IN) === null) becomes(null);
    else void client.getSession().then(({ data }) => becomes(data.session?.user.id ?? null));
  }
}
window.addEventListener("storage", heard);

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const signedIn = () => userId;

/** The signed-in person's id, null for nobody, or undefined while it isn't known yet */
export const useSignedIn = () => useSyncExternalStore(subscribe, signedIn);

/** What goes with every request: the sign-in token, renewed first if it's about to run out */
export async function token(): Promise<string | null> {
  if (!client) return userId ?? null;
  const { data } = await client.getSession();
  return data.session?.access_token ?? null;
}

export type Renewal = "renewed" | "offline" | "refused";

/**
 * Renews the sign-in once the backend has refused the token. If Supabase refuses too, this signs
 * out, because auth-js keeps someone signed in until their token runs out.
 */
export async function renew(): Promise<Renewal> {
  if (client) {
    const { data, error } = await client.refreshSession();
    if (data.session) return "renewed";
    if (isAuthRetryableFetchError(error)) return "offline";
  }
  await signOut();
  return "refused";
}

/** Signs out of this browser, in all its tabs. Other computers stay signed in. */
export async function signOut() {
  if (client) {
    await client.signOut({ scope: "local" });
  } else {
    try {
      localStorage.removeItem(TEAMMATE);
    } catch {
      // The browser won't keep anything, so nothing was kept.
    }
  }
  becomes(null);
}

/** On the local app, signs in as a teammate from the list, with no password. */
export function chooseTeammate(id: string) {
  try {
    localStorage.setItem(TEAMMATE, id);
  } catch {
    // The browser won't keep it, so it lasts until the next refresh.
  }
  becomes(id);
}

const WRONG = "That email and password don't match.";

/** Signs in on the shared app. Returns what went wrong, or null. */
export async function signInWithPassword(email: string, password: string): Promise<string | null> {
  const { error } = await client!.signInWithPassword({ email: email.trim(), password });
  if (!error) return null;
  if (isAuthRetryableFetchError(error)) {
    return "Sign-in can't be reached. Check your internet connection, then try again.";
  }
  if (error.status === 429)
    return "There have been too many tries. Wait a few minutes, then try again.";
  return error.status === 400 ? WRONG : "Signing in didn't work. Try again in a moment.";
}

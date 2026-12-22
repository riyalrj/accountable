/** Loading and saving. */

import { QueryClient, type QueryKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";

import { type Method, request } from "@/lib/api";
import { APP_SETTINGS } from "@/lib/app-settings";
import type {
  Contact,
  ContactPage,
  Dashboard,
  Deal,
  DealPage,
  Entry,
  Kind,
  Me,
  Organization,
  OrganizationPage,
  Stage,
} from "@/lib/types";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // On the local app the backend is on this computer, so it can be reached without the
        // internet. On the shared app, the request says itself when it can't.
        networkMode: "always",
        // Loading again each time the window is clicked could redraw the board in mid-drag.
        refetchOnWindowFocus: false,
        // A load keeps trying by itself while nothing answers, in lib/api.ts.
        retry: false,
      },
    },
  });
}

/** Loads an address such as deals/12/timeline, given as "deals", 12, "timeline". */
function useData<T>(...address: (string | number)[]) {
  return useQuery({
    queryKey: address.map(String),
    queryFn: () => request<T>("GET", address.join("/")),
  });
}

export const useStageList = () => useData<Stage[]>("stages");
export const useOrganizations = () => useData<Organization[]>("organizations");
export const useContacts = () => useData<Contact[]>("contacts");
export const useDeals = () => useData<Deal[]>("deals");
export const useOrganization = (id: string | number) =>
  useData<OrganizationPage>("organizations", id);
export const useContact = (id: string | number) => useData<ContactPage>("contacts", id);
export const useDeal = (id: string | number) => useData<DealPage>("deals", id);
export const useTimeline = (kind: "contacts" | "deals", id: string | number) =>
  useData<Entry[]>(kind, id, "timeline");
export const useDashboard = () => useData<Dashboard>("dashboard");
/** The signed-in person, whose name is null until they've given it */
export const useMe = () => useData<Me>("me");

/** Loads a table again once one of its records turns out to be gone, deleted in another tab. */
export function useReloadIfGone(kind: Kind, gone: boolean) {
  const client = useQueryClient();
  useEffect(() => {
    if (gone) void client.invalidateQueries({ queryKey: [kind], exact: true });
  }, [client, kind, gone]);
}

/**
 * Loads everything on screen again after a save, except what `skip` picks out. The app's settings
 * stay as they are: a save can't change them, and loading them sets up the sign-in again.
 */
export function reloadAfterSave(client: QueryClient, skip?: (key: QueryKey) => boolean) {
  return client.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] !== APP_SETTINGS && !skip?.(queryKey),
  });
}

/**
 * Returns a function that saves a change, then reloads whatever is on screen. Everything loaded
 * counts as out of date after any save, so no screen can be left showing an old figure.
 */
export function useSave() {
  const client = useQueryClient();
  return useCallback(
    async <T>(method: Exclude<Method, "GET">, address: string, body?: unknown): Promise<T> => {
      const answer = await request<T>(method, address, body);
      const [kind, id] = address.split("/");
      // A deleted record is the one thing not to load again: it's gone.
      void reloadAfterSave(
        client,
        (key) => method === "DELETE" && key[0] === kind && key[1] === id,
      );
      return answer;
    },
    [client],
  );
}

/** The top bar's search: what it asks the backend, and when (F3). */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { request } from "@/lib/api";
import type { Kind, StageName } from "@/lib/types";

/** How long typing has to pause before the search is sent */
export const PAUSE = 200;

/**
 * A record that was found, with what's shown under its name: an organization's industry, a
 * contact's job title and organization, or a deal's organization and stage
 */
export type FoundRecord = {
  id: number;
  name: string;
  industry?: string | null;
  job_title?: string | null;
  organization_name?: string | null;
  stage?: StageName;
};

/** Up to 5 of each kind, and how many match in all */
export type Results = Record<Kind, { total: number; found: FoundRecord[] }>;

/** The backend's answer, with the text it was for */
export type Answer = Results & { for: string };

export const KINDS: Kind[] = ["organizations", "contacts", "deals"];

/** The text once typing has paused */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/**
 * Searches for what's typed once typing pauses. Each answer is kept under the text it was for, so
 * one that arrives late never replaces a newer one. The last answer stays until the next arrives.
 */
export function useSearch(typed: string) {
  const wanted = useSettled(typed.trim());
  return useQuery({
    queryKey: ["search", wanted],
    queryFn: async (): Promise<Answer> => {
      const results = await request<Results>("GET", `search?q=${encodeURIComponent(wanted)}`);
      return { ...results, for: wanted };
    },
    enabled: wanted !== "",
    placeholderData: keepPreviousData,
  });
}

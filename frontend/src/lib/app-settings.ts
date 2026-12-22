/** What the browser needs before anyone signs in, from GET /app-settings. */

import { useQuery } from "@tanstack/react-query";

import { load } from "@/lib/api";
import { setTeamZone } from "@/lib/dates";
import { setUp } from "@/lib/session";

export type Teammate = { user_id: string; name: string | null };

export type AppSettings = {
  /** The team's time zone, such as Asia/Kolkata */
  time_zone: string;
  /** On the local app, the made-up teammates */
  teammates?: Teammate[];
  /** On the shared app, Supabase's address and the publishable key */
  supabase?: { url: string; key: string };
};

export const APP_SETTINGS = "app-settings";

async function loadAppSettings() {
  const settings = await load<AppSettings>("/app-settings");
  setTeamZone(settings.time_zone);
  await setUp(settings);
  return settings;
}

/** Loaded once, and kept when someone signs out. */
export const useAppSettings = () =>
  useQuery({ queryKey: [APP_SETTINGS], queryFn: loadAppSettings, staleTime: Infinity });

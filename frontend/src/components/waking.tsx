import { useSyncExternalStore } from "react";

import { isWaitingLong, subscribeToWaits } from "@/lib/api";
import { isShared } from "@/lib/session";

/**
 * R5: on Render's free plan the shared app sleeps, and takes about a minute to wake. Once a screen
 * or a save has waited 5 seconds, this says so.
 */
export function Waking() {
  const waiting = useSyncExternalStore(subscribeToWaits, isWaitingLong);
  if (!waiting || !isShared()) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-5 z-50 mx-auto w-max max-w-[640px] rounded-[12px] bg-message px-5 py-3.5 text-on-message shadow-float"
    >
      Accountable may be waking up. This can take about a minute.
    </p>
  );
}

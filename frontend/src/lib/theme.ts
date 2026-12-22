/**
 * The theme: Light, Dark, or System, which takes the device's mode and follows it (G7, G8). The
 * choice is kept in the browser, and index.html reads it before anything is drawn.
 */

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";

export const THEMES: { value: Theme; name: string }[] = [
  { value: "light", name: "Light" },
  { value: "dark", name: "Dark" },
  { value: "system", name: "System" },
];

/** The same name as when there were only light and dark, so a choice of dark still counts */
const KEY = "accountable-mode";
const DEVICE_IS_DARK = "(prefers-color-scheme: dark)";

function remembered(): Theme {
  try {
    const kept = localStorage.getItem(KEY);
    return kept === "dark" || kept === "system" ? kept : "light";
  } catch {
    return "light";
  }
}

let theme = remembered();
const listeners = new Set<() => void>();

/** Puts a mark on the page, which chooses the value of every color in index.css. */
function markPage() {
  const isDark = theme === "dark" || (theme === "system" && matchMedia(DEVICE_IS_DARK).matches);
  const page = document.documentElement;
  if ((page.dataset.mode === "dark") === isDark) return;
  // Buttons and table cells fade when they're pointed at, and here they'd lag behind the rest.
  page.dataset.switching = "true";
  if (isDark) page.dataset.mode = "dark";
  else delete page.dataset.mode;
  // Asking for a size makes the browser apply the new colors now, before the fades are back.
  page.getBoundingClientRect();
  delete page.dataset.switching;
}

/** Follows the device while System is chosen. main.tsx calls it once, when the app starts. */
export function followDevice() {
  matchMedia(DEVICE_IS_DARK).addEventListener("change", () => {
    if (theme === "system") markPage();
  });
}

export function chooseTheme(next: Theme) {
  theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // The browser won't keep it, so the choice lasts until the next refresh.
  }
  markPage();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const chosenTheme = () => theme;

export const useTheme = () => useSyncExternalStore(subscribe, chosenTheme);

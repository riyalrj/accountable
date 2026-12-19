import { MoonIcon, SunIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Puts a mark on the page, which chooses the value of every color in index.css. */
function markPage(isDark: boolean) {
  const page = document.documentElement;
  // Buttons and table cells fade when they're pointed at, and here they'd lag behind the rest.
  page.dataset.switching = "true";
  if (isDark) page.dataset.mode = "dark";
  else delete page.dataset.mode;
  // Asking for a size makes the browser apply the new colors now, before the fades are back.
  page.getBoundingClientRect();
  delete page.dataset.switching;
}

/** Keeps the choice in the browser. index.html reads it when the app opens. */
function remember(isDark: boolean) {
  try {
    localStorage.setItem("accountable-mode", isDark ? "dark" : "light");
  } catch {
    // The browser won't keep it, so the choice lasts until the next refresh.
  }
}

/** Switches between light and dark mode (G7). */
export function ModeButton() {
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.mode === "dark");
  const name = `Switch to ${isDark ? "light" : "dark"} mode`;

  function change() {
    setIsDark(!isDark);
    markPage(!isDark);
    remember(!isDark);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="-mr-2 hover:bg-panel"
      aria-label={name}
      title={name}
      onClick={change}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}

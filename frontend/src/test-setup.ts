import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

import { setTeamZone } from "@/lib/dates";
import { chooseTeammate } from "@/lib/session";

// A slow computer once failed a good test. Waiting longer changes nothing a test checks.
configure({ asyncUtilTimeout: 5000 });

// jsdom doesn't lay anything out, so it leaves these out, and the menus and lists call them.
class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoResizeObserver as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
// A device set to light mode, unless a test says otherwise
window.matchMedia ??= (media: string) =>
  ({
    matches: false,
    media,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;
Element.prototype.hasPointerCapture ??= () => false;
window.scrollTo = () => {};

// React's warnings only show here, because the app runs React's production version.
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, "error");
  // Every test starts signed in as Alex Rivera, on the local app
  localStorage.clear();
  chooseTeammate("made-up-alex");
  // The team is where the computer is, unless a test says otherwise. dates.test.ts and the activity
  // form's test put them in different time zones.
  setTeamZone("America/New_York");
});
afterEach(() => {
  cleanup();
  expect(errors.mock.calls, "errors in the console").toEqual([]);
});

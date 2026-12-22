import { afterEach, beforeEach, expect, test, vi } from "vitest";

type ThemeModule = typeof import("@/lib/theme");

/** The theme as a newly opened app has it, reading what the browser kept */
async function freshStart(): Promise<ThemeModule> {
  vi.resetModules();
  return import("@/lib/theme");
}

/** A device set to light or dark mode, which can be changed while the app is open */
function pretendDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", () => query);
  return (nowDark: boolean) => {
    query.matches = nowDark;
    for (const listener of listeners) listener();
  };
}

const isDark = () => document.documentElement.dataset.mode === "dark";

beforeEach(() => {
  delete document.documentElement.dataset.mode;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("the theme is Light until another is chosen, even on a dark device (G8)", async () => {
  pretendDevice(true);
  const { chosenTheme } = await freshStart();
  expect(chosenTheme()).toBe("light");
  expect(isDark()).toBe(false);
});

test("Dark and Light put the app in that mode, and the choice is kept (G7, G8)", async () => {
  const theme = await freshStart();
  theme.chooseTheme("dark");
  expect(isDark()).toBe(true);
  expect(document.documentElement.dataset.switching).toBeUndefined();
  expect((await freshStart()).chosenTheme()).toBe("dark");

  theme.chooseTheme("light");
  expect(isDark()).toBe(false);
  expect((await freshStart()).chosenTheme()).toBe("light");
});

test("a choice of dark made with the old button still counts, and anything else is Light", async () => {
  localStorage.setItem("accountable-mode", "dark");
  expect((await freshStart()).chosenTheme()).toBe("dark");
  localStorage.setItem("accountable-mode", "purple");
  expect((await freshStart()).chosenTheme()).toBe("light");
});

test("System takes the device's mode, and follows it while it's chosen (G7)", async () => {
  const setDevice = pretendDevice(false);
  const { chooseTheme, followDevice } = await freshStart();
  followDevice();
  chooseTheme("system");
  expect(isDark()).toBe(false);
  setDevice(true);
  expect(isDark()).toBe(true);
  setDevice(false);
  expect(isDark()).toBe(false);

  chooseTheme("light");
  setDevice(true);
  expect(isDark()).toBe(false);
  chooseTheme("system");
  expect(isDark()).toBe(true);
});

test("System chosen before opens in the device's mode", async () => {
  pretendDevice(true);
  localStorage.setItem("accountable-mode", "system");
  const { chosenTheme } = await freshStart();
  expect(chosenTheme()).toBe("system");
});

test("when the browser won't keep anything, the choice lasts until the next refresh", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Access is denied for this document.", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Access is denied for this document.", "SecurityError");
  });
  const { chooseTheme, chosenTheme } = await freshStart();
  expect(chosenTheme()).toBe("light");
  chooseTheme("dark");
  expect(chosenTheme()).toBe("dark");
  expect(isDark()).toBe(true);
  expect((await freshStart()).chosenTheme()).toBe("light");
});

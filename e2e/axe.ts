/** The accessibility checks, which every screen's tests can use. */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect } from "./app";

/** Text contrast, labels on controls, and the rest of what axe can check */
export async function check(page: Page, screen: string) {
  // Text has less contrast while a dialog is fading in.
  await page.waitForFunction(() =>
    document.getAnimations().every(({ playState }) => playState !== "running"),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  const problems = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((n) => n.target).join(", ")}`,
  );
  expect.soft(problems, screen).toEqual([]);
}

/** Presses Tab until something is reached, checking that the focus can be seen on the way. */
export async function tabTo(page: Page, name: RegExp) {
  for (let presses = 0; presses < 80; presses++) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      const labels = (element as HTMLInputElement).labels;
      return {
        name: (element.ariaLabel ?? labels?.[0]?.textContent ?? element.textContent ?? "").trim(),
        seen: style.outlineStyle !== "none" && style.outlineWidth !== "0px",
      };
    });
    expect(focus.seen, `the focus on "${focus.name}" can be seen`).toBe(true);
    if (name.test(focus.name)) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

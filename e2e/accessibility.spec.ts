import { button, expect, heading, message, MODES, openIn, row, test } from "./app";
import { check, tabTo } from "./axe";
import { card, cards, openBoard, save } from "./board";
import { PRETEND_PORT } from "./settings";

for (const mode of MODES) {
  test.describe(`in ${mode} mode`, () => {
    test.beforeEach(({ page }) => openIn(page, mode));

    test("every screen has enough contrast, and labels on its controls", async ({ page }) => {
      for (const address of [
        "/",
        "/organizations",
        "/contacts",
        "/contacts?status=lead",
        "/deals",
        "/pipeline",
        "/nothing-here",
      ]) {
        await page.goto(address);
        await expect(heading(page)).toBeAttached();
        if (address !== "/nothing-here") {
          await expect(page.locator("main").getByText(/\$|@/).first()).toBeVisible();
        }
        await check(page, address);
      }
    });

    test("so does every record's page, form and message", async ({ page }) => {
      for (const [address, name, noun] of [
        ["/organizations", "Harbor Foods", "organization"],
        ["/contacts", "Grace Okafor", "contact"],
        ["/deals", "Till replacement", "deal"],
      ]) {
        await page.goto(`${address}?search=${name}`);
        await button(page, `Add ${noun}`).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await check(page, `add ${noun}`);
        await page.keyboard.press("Escape");

        await button(page, `Delete ${name}`).click();
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await check(page, `delete ${noun}`);
        await page.keyboard.press("Escape");

        await page.getByRole("link", { name, exact: true }).first().click();
        await expect(heading(page)).toHaveText(name);
        await check(page, name);
      }

      await button(page, "Log activity").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await check(page, "log activity");
    });

    test("so does what opens or changes along the way", async ({ page }) => {
      const bars = page.getByRole("application", { name: /^Deals won/ });
      await bars.locator(".recharts-bar-rectangle").last().hover();
      await expect(page.getByRole("status")).toContainText("won");
      await check(page, "a chart's figure");

      await page.goto("/deals");
      await button(page, "Add deal").click();
      const form = page.getByRole("dialog");
      await form.getByRole("button", { name: "Add deal" }).click();
      await expect(form.getByText("Enter the deal's name.")).toBeVisible();
      await check(page, "a form with errors");
      await form.getByRole("combobox", { name: "Main contact" }).click();
      await expect(page.getByRole("option", { name: "Grace Okafor" })).toBeVisible();
      await check(page, "an open menu");

      await openBoard(page);
      await card(page, "Claims portal").focus();
      await page.keyboard.press("Space");
      await expect(card(page, "Claims portal")).toHaveCSS("position", "fixed");
      await check(page, "a card that's been picked up");
      for (let column = 0; column < 3; column++) await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Space");
      await expect(message(page, /^Deal won/)).toBeVisible();
      // The message slides in.
      await page.waitForTimeout(500);
      await check(page, "deal won");
    });

    test("so do the sign-in screens and the name screen", async ({ page }) => {
      await page.evaluate(() => localStorage.removeItem("accountable-teammate"));
      await page.reload();
      await expect(page.getByRole("heading", { name: "Choose a teammate" })).toBeVisible();
      await check(page, "choose a teammate");

      await page.evaluate(() => localStorage.setItem("accountable-teammate", "made-up-new"));
      await page.reload();
      await button(page, "Continue").click();
      await expect(page.getByText("Enter your name.")).toBeVisible();
      await check(page, "your name, with what's wrong");

      // The shared app, which keeps its own choice of mode
      await page.addInitScript((dark) => {
        if (dark) localStorage.setItem("accountable-mode", "dark");
      }, mode === "dark");
      await page.goto(`http://localhost:${PRETEND_PORT}/`);
      await button(page, "Sign in").click();
      await expect(page.getByText("Enter your email and password.")).toBeVisible();
      if (mode === "dark") await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
      await check(page, "sign in, with what's wrong");
    });

    test("a contact can be added with the keyboard only", async ({ page }) => {
      await page.goto("/");
      await expect(heading(page)).toBeAttached();
      await tabTo(page, /^Contacts$/);
      await page.keyboard.press("Enter");
      await expect(heading(page)).toHaveText("Contacts");
      await tabTo(page, /^Add contact$/);
      await page.keyboard.press("Enter");

      await expect(page.getByLabel("Name")).toBeFocused();
      await page.keyboard.type("Ines Duarte");
      await tabTo(page, /^Organization/);
      await page.keyboard.press("Enter");
      await page.keyboard.type("Harbor");
      await expect(page.getByRole("option", { name: "Harbor Foods" })).toBeVisible();
      await page.keyboard.press("Enter");
      await tabTo(page, /^Add contact$/);
      await page.keyboard.press("Enter");

      await expect(message(page, "Ines Duarte added")).toBeVisible();
      await expect(row(page, "Ines Duarte")).toContainText("Harbor Foods");
    });

    test("a card can be moved with the keyboard only", async ({ page }) => {
      await openBoard(page);
      const first = (await cards(page, "New").first().textContent())!;
      await tabTo(page, new RegExp(`^${first}`));
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowRight");
      await save(page, () => page.keyboard.press("Space"));
      await expect(cards(page, "Qualified")).toContainText([first]);
    });

    test("a win can be undone with the keyboard only", async ({ page }) => {
      await openBoard(page);
      await tabTo(page, /^Claims portal/);
      await page.keyboard.press("Space");
      for (let column = 0; column < 3; column++) await page.keyboard.press("ArrowRight");
      await save(page, () => page.keyboard.press("Space"));
      await expect(message(page, /^Deal won/)).toBeVisible();
      await tabTo(page, /^Undo$/);
      await page.keyboard.press("Enter");
      await expect(message(page, "Claims portal is back in Qualified")).toBeVisible();
    });
  });
}

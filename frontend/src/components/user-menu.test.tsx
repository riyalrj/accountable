import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";

import { UserMenu } from "@/components/user-menu";
import { signedIn } from "@/lib/session";
import { chooseTheme, chosenTheme } from "@/lib/theme";
import { draw, pretendBackend } from "@/test-utils";

afterEach(() => chooseTheme("light"));

const button = (name = "Alex Rivera") =>
  screen.findByRole("button", { name: new RegExp(`, menu for ${name}$`) });
const isDark = () => document.documentElement.dataset.mode === "dark";

test.each([
  ["Priya Shah", "PS"],
  ["Cher", "C"],
  ["Mary Anne Lee", "ML"],
  ["ana de souza", "AS"],
])("the button shows the initials of %j, and the whole name on hover (U7)", async (name, shown) => {
  pretendBackend({ "GET me": { name } });
  draw(<UserMenu />);
  const opener = await button(name);
  expect(opener).toHaveTextContent(shown);
  // Its name starts with what it shows, for someone using speech.
  expect(opener).toHaveAccessibleName(`${shown}, menu for ${name}`);
  expect(opener).toHaveAttribute("title", `Menu for ${name}`);
});

test("the menu has your name, the three themes with the current one marked, and Sign out", async () => {
  pretendBackend({});
  draw(<UserMenu />);
  await userEvent.click(await button());
  const menu = screen.getByRole("menu");
  expect(within(menu).getByText("Alex Rivera")).toBeVisible();
  const themes = within(menu).getByRole("group", { name: "Theme" });
  expect(
    within(themes)
      .getAllByRole("menuitemradio")
      .map((item) => [item.textContent, item.getAttribute("aria-checked")]),
  ).toEqual([
    ["Light", "true"],
    ["Dark", "false"],
    ["System", "false"],
  ]);
  expect(within(menu).getByRole("menuitem", { name: "Sign out" })).toBeVisible();
});

test("choosing a theme closes the menu and leaves the focus on the button (G7)", async () => {
  pretendBackend({});
  draw(<UserMenu />);
  const opener = await button();
  await userEvent.click(opener);
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(screen.queryByRole("menu")).toBeNull();
  expect(isDark()).toBe(true);
  expect(chosenTheme()).toBe("dark");
  expect(opener).toHaveFocus();

  await userEvent.click(opener);
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("clicking elsewhere closes the menu, and the focus stays where it was clicked", async () => {
  pretendBackend({});
  draw(
    <>
      <UserMenu />
      <button type="button">Elsewhere</button>
    </>,
  );
  await userEvent.click(await button());
  await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(screen.queryByRole("menu")).toBeNull();
  expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();

  // And the next time, choosing a theme gives the focus back to the menu's button.
  await userEvent.click(await button());
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(await button()).toHaveFocus();
});

test("it all works from the keyboard", async () => {
  pretendBackend({});
  draw(<UserMenu />);
  (await button()).focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menu")).toBeVisible();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(chosenTheme()).toBe("system");
  expect(await button()).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(chosenTheme()).toBe("system");
});

test("Sign out signs this browser out (U8)", async () => {
  pretendBackend({});
  draw(<UserMenu />);
  expect(signedIn()).toBe("made-up-alex");
  await userEvent.click(await button());
  await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signedIn()).toBeNull();
  expect(localStorage.getItem("accountable-teammate")).toBeNull();
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { ModeButton } from "@/components/mode-button";

const page = document.documentElement;
const button = () => screen.getByRole("button");
const saved = () => localStorage.getItem("accountable-mode");

beforeEach(() => {
  localStorage.clear();
  delete page.dataset.mode;
});

test("pressing it switches to dark mode and keeps the choice, and pressing it again goes back", async () => {
  const user = userEvent.setup();
  render(<ModeButton />);
  expect(button()).toHaveAccessibleName("Switch to dark mode");

  await user.click(button());
  expect(page).toHaveAttribute("data-mode", "dark");
  expect(saved()).toBe("dark");
  expect(button()).toHaveAccessibleName("Switch to light mode");
  expect(button()).toHaveAttribute("title", "Switch to light mode");

  await user.click(button());
  expect(page).not.toHaveAttribute("data-mode");
  expect(saved()).not.toBe("dark");
  expect(button()).toHaveAccessibleName("Switch to dark mode");
});

test("the focus stays on it when it's pressed", async () => {
  const user = userEvent.setup();
  render(<ModeButton />);
  await user.tab();
  expect(button()).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(button()).toHaveAccessibleName("Switch to light mode");
  expect(button()).toHaveFocus();
});

test("on a page that opened dark, it offers light mode", () => {
  page.dataset.mode = "dark";
  render(<ModeButton />);
  expect(button()).toHaveAccessibleName("Switch to light mode");
});

test("it still switches when the browser won't keep the choice", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
  render(<ModeButton />);
  await userEvent.setup().click(button());
  expect(page).toHaveAttribute("data-mode", "dark");
  expect(button()).toHaveAccessibleName("Switch to light mode");
});

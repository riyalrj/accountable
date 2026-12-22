import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import * as session from "@/lib/session";
import { SignInPage } from "@/pages/sign-in";
import { LOCAL_SETTINGS } from "@/test-utils";

vi.mock("@/lib/session", async (original) => ({
  ...(await original<typeof session>()),
  signInWithPassword: vi.fn(),
  chooseTeammate: vi.fn(),
}));

const SHARED = { time_zone: "Asia/Kolkata", supabase: { url: "https://x.supabase.co", key: "k" } };
const WRONG = "That email and password don't match.";

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const signIn = () => userEvent.click(screen.getByRole("button", { name: "Sign in" }));

test("on the local app, the teammates are listed with their initials, and one has no name yet", () => {
  render(<SignInPage settings={LOCAL_SETTINGS} />);
  expect(screen.getByRole("heading", { name: "Choose a teammate" })).toBeVisible();
  const choices = within(screen.getByRole("list")).getAllByRole("button");
  expect(choices.map((choice) => choice.textContent)).toEqual([
    "ARAlex Rivera",
    "JLJordan Lee",
    "SWSam Whitfield",
    "?New teammate",
  ]);
  expect(
    screen.getByText("This is the local app, with its own data. No password needed."),
  ).toBeVisible();
  expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
});

test("on the local app, choosing a teammate signs in as them", async () => {
  render(<SignInPage settings={LOCAL_SETTINGS} />);
  await userEvent.click(screen.getByRole("button", { name: "New teammate" }));
  expect(session.chooseTeammate).toHaveBeenCalledWith("made-up-new");
});

test("on the shared app, it asks for an email and password, and says who to ask about an account", () => {
  render(<SignInPage settings={SHARED} />);
  expect(email()).toHaveAttribute("type", "email");
  expect(password()).toHaveAttribute("type", "password");
  expect(
    screen.getByText(
      "No account, or forgotten your password? Ask whoever looks after Accountable for your team.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(document.title).toBe("Sign in - Accountable");
});

test("a wrong email or password says they don't match, and keeps the email", async () => {
  vi.mocked(session.signInWithPassword).mockResolvedValue(WRONG);
  render(<SignInPage settings={SHARED} />);
  await userEvent.type(email(), "priya@example.com");
  await userEvent.type(password(), "not-it");
  await signIn();
  expect(await screen.findByRole("alert")).toHaveTextContent(WRONG);
  expect(session.signInWithPassword).toHaveBeenCalledWith("priya@example.com", "not-it");
  expect(email()).toHaveValue("priya@example.com");
  expect(password()).toHaveValue("");
});

test.each([
  "Sign-in can't be reached. Check your internet connection, then try again.",
  "There have been too many tries. Wait a few minutes, then try again.",
])("it says what else went wrong: %s", async (message) => {
  vi.mocked(session.signInWithPassword).mockResolvedValue(message);
  render(<SignInPage settings={SHARED} />);
  await userEvent.type(email(), "priya@example.com");
  await userEvent.type(password(), "a-password");
  await signIn();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("a blank email or password is pointed out, and nothing is sent", async () => {
  render(<SignInPage settings={SHARED} />);
  await signIn();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter your email and password.");
  await userEvent.type(email(), "priya@example.com");
  await signIn();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter your email and password.");
  expect(session.signInWithPassword).not.toHaveBeenCalled();
});

test("pressing Enter signs in, once", async () => {
  // Still waiting for Supabase when Enter is pressed again
  vi.mocked(session.signInWithPassword).mockReturnValue(new Promise(() => {}));
  render(<SignInPage settings={SHARED} />);
  await userEvent.type(email(), "priya@example.com");
  await userEvent.type(password(), "a-password{Enter}{Enter}");
  expect(session.signInWithPassword).toHaveBeenCalledOnce();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

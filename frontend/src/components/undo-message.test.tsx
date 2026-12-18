import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { UndoMessage } from "@/components/undo-message";
import { answer, deal, draw, pretendBackend } from "@/test-utils";

const onClose = vi.fn();
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
});
afterEach(() => vi.useRealTimers());

const pass = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

function show(undo: unknown = deal()) {
  const changes = pretendBackend({ "POST stage-changes/9/undo": undo });
  draw(
    <>
      <Toaster />
      <ol>
        <li tabIndex={0}>
          <UndoMessage stageChangeId={9} undone="Till replacement is back in Proposal" onClose={onClose}>
            Till replacement marked as won.
          </UndoMessage>
        </li>
      </ol>
      <button>Elsewhere</button>
    </>,
  );
  return changes;
}

const undo = () => screen.getByRole("button", { name: "Undo" });

test("it goes after 10 seconds", async () => {
  show();
  await pass(9);
  expect(onClose).not.toHaveBeenCalled();
  await pass(1.5);
  expect(onClose).toHaveBeenCalledOnce();
});

test("it waits while the pointer is on it", async () => {
  show();
  await pass(8);
  await user.hover(screen.getByText("Till replacement marked as won."));
  await pass(60);
  expect(onClose).not.toHaveBeenCalled();
  await user.hover(screen.getByRole("button", { name: "Elsewhere" }));
  await pass(9);
  expect(onClose).not.toHaveBeenCalled();
  await pass(1.5);
  expect(onClose).toHaveBeenCalledOnce();
});

test("it waits while the keyboard focus is on it, even after the pointer leaves", async () => {
  show();
  act(() => undo().focus());
  await user.hover(undo());
  await user.hover(screen.getByRole("button", { name: "Elsewhere" }));
  await pass(60);
  expect(onClose).not.toHaveBeenCalled();
  act(() => screen.getByRole("button", { name: "Elsewhere" }).focus());
  await pass(10.5);
  expect(onClose).toHaveBeenCalledOnce();
});

test("Undo asks the backend, says it's done and closes", async () => {
  const changes = show();
  await user.click(undo());
  expect(changes).toMatchObject([{ method: "POST", address: "stage-changes/9/undo" }]);
  expect(await screen.findByText("Till replacement is back in Proposal")).toBeInTheDocument();
  expect(onClose).toHaveBeenCalledOnce();
});

test("a refused Undo gives the reason and closes", async () => {
  const message = "The deal's stage has changed since the move, so it can't be undone.";
  show(() => answer({ message, fields: {} }, 409));
  await user.click(undo());
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(onClose).toHaveBeenCalledOnce();
});

test("if the backend can't be reached, it stays so Undo can be tried again", async () => {
  show(() => new Response("", { status: 502 }));
  await user.click(undo());
  expect(await screen.findByText(/can't be reached/)).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  expect(undo()).toBeEnabled();
});

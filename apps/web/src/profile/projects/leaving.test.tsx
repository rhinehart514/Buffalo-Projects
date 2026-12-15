import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { deleteWithUndo, useLeaving } from "./leaving";

import { UNDO_FOR_MS } from "@/components/patterns/Say/say";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import type { DeleteLater } from "@/profile/public/record/ownerClient";

/** A delete that records what was asked of it instead of sending. */
function waiting() {
  const asked: string[] = [];
  let sent = false;
  const later: DeleteLater = {
    done: new Promise(() => undefined),
    now: () => {
      sent = true;
      asked.push("now");
    },
    undo: () => {
      asked.push("undo");
      return !sent;
    },
  };
  return { later, asked };
}

const koda = { id: "p1", name: "Koda" };

afterEach(() => {
  vi.useRealTimers();
});

it("hides the project at once, and Undo in the toast puts it back without sending", async () => {
  render(<SayToaster />);
  const leaving = renderHook(() => useLeaving());
  const { later, asked } = waiting();
  act(() => deleteWithUndo(koda, { later }));
  expect(leaving.result.current.has("p1")).toBe(true);
  expect(await screen.findByText("Koda deleted")).toBeInTheDocument();

  // A click, not a pointer press: sonner captures the pointer, which jsdom lacks.
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(asked).toEqual(["undo"]);
  expect(leaving.result.current.has("p1")).toBe(false);
});

it("sends the delete when the toast's Undo window runs out, and keeps it hidden", async () => {
  vi.useFakeTimers();
  render(<SayToaster />);
  const leaving = renderHook(() => useLeaving());
  const { later, asked } = waiting();
  act(() => deleteWithUndo({ id: "p2", name: "Quiet one" }, { later }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(UNDO_FOR_MS + 1000);
  });
  expect(asked).toEqual(["now"]);
  expect(leaving.result.current.has("p2")).toBe(true);
});

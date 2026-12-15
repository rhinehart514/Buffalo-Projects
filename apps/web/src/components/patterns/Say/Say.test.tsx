import { act, fireEvent, render, screen } from "@testing-library/react";
import { isValidElement } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { say, SAID_FOR_MS, UNDO_FOR_MS } from "./say";
import { SayCapsule } from "./SayCapsule";
import { UndoCountdown } from "./UndoCountdown";

function Capsule() {
  return (
    <SayCapsule
      holderClassName="holder"
      capsuleClassName="capsule"
      undoKeyAllowed={() => true}
      fallbackFocusId="main"
    />
  );
}

describe("say", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("says it in the capsule, then lets it go after SAID_FOR_MS", () => {
    render(<Capsule />);
    act(() => say({ text: "Saved", irreversible: true }));
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    act(() => {
      vi.advanceTimersByTime(SAID_FOR_MS + 400);
    });
    expect(screen.getByRole("status")).not.toHaveTextContent("Saved");
  });

  it("offers Undo for UNDO_FOR_MS, by button or by z", () => {
    const undo = vi.fn();
    render(<Capsule />);
    act(() => say({ text: "Removed", undo }));
    act(() => {
      vi.advanceTimersByTime(SAID_FOR_MS + 400);
    });
    expect(screen.getByRole("button", { name: /Undo/ })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "z" });
    expect(undo).toHaveBeenCalledTimes(1);

    act(() => say({ text: "Removed again", undo }));
    act(() => {
      vi.advanceTimersByTime(UNDO_FOR_MS - 1);
    });
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }));
    expect(undo).toHaveBeenCalledTimes(2);
  });

  it("keeps a failure until it is dismissed or its time is up", () => {
    render(<Capsule />);
    act(() => say({ text: "Couldn’t save", keep: true, irreversible: true }));
    act(() => {
      vi.advanceTimersByTime(SAID_FOR_MS + 400);
    });
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByRole("status")).not.toHaveTextContent("Couldn’t save");
  });

  it("says the corner-toast look through sonner, and never in the capsule", () => {
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    const error = vi.spyOn(toast, "error").mockReturnValue(1);
    render(<Capsule />);
    act(() =>
      say({ look: "toast", tone: "done", text: "Copied", irreversible: true }),
    );
    const manage = { label: "Manage", onClick: () => undefined };
    act(() =>
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t save",
        detail: "Try again.",
        action: manage,
        irreversible: true,
      }),
    );
    expect(success).toHaveBeenCalledWith("Copied");
    expect(error).toHaveBeenCalledWith("Couldn’t save", {
      description: "Try again.",
      action: manage,
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("drops what is said while no capsule is mounted", () => {
    act(() => say({ text: "Nobody hears this", irreversible: true }));
    render(<Capsule />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("will not take a message that says nothing about undoing it", () => {
    // @ts-expect-error: every message carries undo or says irreversible.
    const unsaid: Parameters<typeof say>[0] = { text: "Saved" };
    expect(unsaid.text).toBe("Saved");
  });
});

describe("say countdown", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it("keeps an undo toast until its countdown ends, not sonner's timer", () => {
    const success = vi.spyOn(toast, "success");
    say({
      look: "toast",
      tone: "done",
      text: "Removed",
      undo: () => {},
      countdown: true,
    });
    const options = success.mock.calls[0]?.[1];
    expect(options?.duration).toBe(Number.POSITIVE_INFINITY);
    expect(options?.action).toEqual(expect.objectContaining({ label: "Undo" }));
    expect(isValidElement(options?.description)).toBe(true);
  });
  it("counts the seconds left down and ends the toast at zero", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    render(<UndoCountdown until={Date.now() + UNDO_FOR_MS} onDone={done} />);
    expect(screen.getByText(`Undo for ${UNDO_FOR_MS / 1000}s`)).toBeVisible();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(
      screen.getByText(`Undo for ${UNDO_FOR_MS / 1000 - 5}s`),
    ).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(UNDO_FOR_MS);
    });
    expect(done).toHaveBeenCalledTimes(1);
  });
});

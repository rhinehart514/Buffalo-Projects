// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfirmButton } from "./ConfirmButton";

afterEach(cleanup);
describe("explicit destructive-action confirmation", () => {
  it("does not execute the action until the second, labeled confirmation", () => {
    const run = vi.fn();
    render(
      <ConfirmButton
        label="Remove"
        question="Remove this private intention?"
        onConfirm={run}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(run).not.toHaveBeenCalled();
    expect(
      screen.getByRole("group", { name: "Remove this private intention?" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm remove" }));
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("cancels without side effects and returns focus to the trigger", () => {
    const run = vi.fn();
    render(<ConfirmButton label="Remove" question="Remove?" onConfirm={run} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(run).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Remove" }),
    );
  });
  it("supports Escape and prevents a disabled trigger from opening", () => {
    const run = vi.fn();
    const result = render(
      <ConfirmButton label="Remove" question="Remove?" onConfirm={run} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.keyDown(screen.getByRole("group"), { key: "Escape" });
    expect(screen.queryByRole("group")).toBeNull();
    result.rerender(
      <ConfirmButton
        label="Remove"
        question="Remove?"
        onConfirm={run}
        disabled
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByRole("group")).toBeNull();
  });
});

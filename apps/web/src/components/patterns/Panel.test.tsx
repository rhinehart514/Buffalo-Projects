import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Panel } from "./Panel";

/** A row with a control that opens a panel under it, as the profile table does. */
function Row({ returnFocus }: { returnFocus?: boolean }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div data-testid="row">
      <button type="button" onClick={() => setOpen(true)}>
        Open result
      </button>
      <button type="button">Next row</button>
      {open ? (
        <Panel
          ref={panel}
          aria-label="Result"
          tabIndex={-1}
          returnFocus={returnFocus}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        >
          <button type="button" onClick={() => panel.current?.focus()}>
            Hand the fix to your agent
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Done
          </button>
        </Panel>
      ) : null}
    </div>
  );
}

describe("Panel contract", () => {
  it("is a named, non-modal dialog rendered in place", async () => {
    const user = userEvent.setup();
    render(<Row />);
    await user.click(screen.getByRole("button", { name: "Open result" }));

    const panel = screen.getByRole("dialog", { name: "Result" });
    expect(screen.getByTestId("row")).toContainElement(panel);
    expect(panel).not.toHaveAttribute("aria-modal", "true");
    // Nothing is trapped: the rest of the page stays in reach.
    await user.click(screen.getByRole("button", { name: "Next row" }));
    expect(screen.getByRole("button", { name: "Next row" })).toHaveFocus();
  });

  it("hands its node to the caller's ref", async () => {
    const user = userEvent.setup();
    render(<Row />);
    await user.click(screen.getByRole("button", { name: "Open result" }));
    await user.click(
      screen.getByRole("button", { name: "Hand the fix to your agent" }),
    );
    expect(screen.getByRole("dialog", { name: "Result" })).toHaveFocus();
  });

  it("gives focus back to its opener when it closes from inside", async () => {
    const user = userEvent.setup();
    render(<Row />);
    const opener = screen.getByRole("button", { name: "Open result" });
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("gives focus back on Escape", async () => {
    const user = userEvent.setup();
    render(<Row />);
    const opener = screen.getByRole("button", { name: "Open result" });
    await user.click(opener);
    screen.getByRole("button", { name: "Done" }).focus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("never pulls focus back from somewhere the person went", () => {
    function Shown({ open }: { open: boolean }) {
      return (
        <>
          <button type="button">Open result</button>
          <button type="button">Next row</button>
          {open ? (
            <Panel aria-label="Result">
              <button type="button">Inside</button>
            </Panel>
          ) : null}
        </>
      );
    }
    const { rerender } = render(<Shown open={false} />);
    screen.getByRole("button", { name: "Open result" }).focus();
    rerender(<Shown open />);
    const elsewhere = screen.getByRole("button", { name: "Next row" });
    elsewhere.focus();
    rerender(<Shown open={false} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(elsewhere).toHaveFocus();
  });

  it("leaves focus alone when the caller decides where it goes", async () => {
    const user = userEvent.setup();
    render(<Row returnFocus={false} />);
    const opener = screen.getByRole("button", { name: "Open result" });
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(opener).not.toHaveFocus();
  });
});

describe("a panel that closes on Escape", () => {
  it("takes focus when it opens and keeps Escape from reaching the page", async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    window.addEventListener("keydown", onPage);
    function Closing() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open ? (
            <Panel aria-label="Closing" onEscape={() => setOpen(false)} />
          ) : null}
        </div>
      );
    }
    render(<Closing />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog", { name: "Closing" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onPage).not.toHaveBeenCalled();
    window.removeEventListener("keydown", onPage);
  });
});

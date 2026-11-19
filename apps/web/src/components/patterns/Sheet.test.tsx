import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Sheet } from "./Sheet";

/** A profile screen with a control that opens a sheet over it. */
function Screen({
  locked = false,
  focusName = false,
  onClose = () => undefined,
}: {
  locked?: boolean;
  focusName?: boolean;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const name = useRef<HTMLInputElement>(null);
  return (
    <div data-instrument="">
      <button type="button" onClick={() => setOpen(true)}>
        Post a role
      </button>
      <button type="button">Elsewhere</button>
      {open ? (
        <Sheet
          title="New role"
          locked={locked}
          initialFocus={focusName ? name : undefined}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <button type="button">Pick a day</button>
          <input ref={name} aria-label="Name" />
          <button type="button">Post</button>
        </Sheet>
      ) : null}
    </div>
  );
}

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  const opener = screen.getByRole("button", { name: "Post a role" });
  await user.click(opener);
  const sheet = await screen.findByRole("dialog", { name: "New role" });
  return { opener, sheet };
}

describe("Sheet contract", () => {
  it("opens as a titled modal inside the screen and moves focus into it", async () => {
    const user = userEvent.setup();
    const { container } = render(<Screen />);
    const { sheet } = await openSheet(user);

    expect(container.querySelector("[data-instrument]")).toContainElement(
      sheet,
    );
    await waitFor(() =>
      expect(sheet).toContainElement(document.activeElement as HTMLElement),
    );
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("puts the cursor where it is told to", async () => {
    const user = userEvent.setup();
    render(<Screen focusName />);
    await openSheet(user);
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus(),
    );
  });

  it("traps focus while it is open", async () => {
    const user = userEvent.setup();
    render(<Screen />);
    const { sheet } = await openSheet(user);
    await waitFor(() =>
      expect(sheet).toContainElement(document.activeElement as HTMLElement),
    );

    // Forward past "Post" and back past "Pick a day" both wrap around: the
    // engine's focus guards hand focus back inside on the next tick.
    const visited = new Set<string>();
    for (let step = 0; step < 8; step += 1) {
      await user.tab(step >= 4 ? { shift: true } : undefined);
      await waitFor(() =>
        expect(sheet).toContainElement(document.activeElement as HTMLElement),
      );
      visited.add(
        document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent ??
          "",
      );
    }
    expect([...visited].sort()).toEqual([
      "Close",
      "Name",
      "Pick a day",
      "Post",
    ]);
    // The page behind is out of reach for the keyboard and assistive tech.
    expect(screen.getByText("Elsewhere")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("closes on Escape, then lets go and gives focus back to its opener", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Screen onClose={onClose} />);
    const { opener } = await openSheet(user);

    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("closes from its ×", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Screen onClose={onClose} />);
    const { opener } = await openSheet(user);

    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("stays while it is locked for a save", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Screen locked onClose={onClose} />);
    await openSheet(user);

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.getByRole("dialog", { name: "New role" }),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

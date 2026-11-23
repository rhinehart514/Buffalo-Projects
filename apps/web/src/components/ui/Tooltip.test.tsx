import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Button } from "./Button";
import { Tooltip } from "./Tooltip";

function Toolbar() {
  return (
    <Tooltip.Provider>
      <Tooltip label="Previous result">
        <Button size="icon" variant="ghost" aria-label="Show previous result">
          ‹
        </Button>
      </Tooltip>
      <Tooltip label="Next result">
        <Button size="icon" variant="ghost" aria-label="Show next result">
          ›
        </Button>
      </Tooltip>
    </Tooltip.Provider>
  );
}

/** The open tooltip plate showing `text`, if there is one. */
function popup(text: string) {
  return (
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="tooltip-popup"][data-open]',
      ),
    ].find((element) => element.textContent === text) ?? null
  );
}

describe("Tooltip", () => {
  it("leaves the control's own name in charge and hides its words from assistive tech", async () => {
    const user = userEvent.setup();
    render(<Toolbar />);

    const previous = screen.getByRole("button", {
      name: "Show previous result",
    });
    expect(previous).not.toHaveAttribute("title");

    await user.hover(previous);
    await waitFor(() => expect(popup("Previous result")).not.toBeNull());
    expect(popup("Previous result")).toHaveAttribute("aria-hidden", "true");
    // The tooltip never renames or describes the button.
    expect(
      screen.getByRole("button", { name: "Show previous result" }),
    ).toBeInTheDocument();
  });

  it("shows a neighbor's tooltip at once after the first one has warmed up", async () => {
    const user = userEvent.setup();
    render(<Toolbar />);

    const previous = screen.getByRole("button", {
      name: "Show previous result",
    });
    const next = screen.getByRole("button", { name: "Show next result" });

    await user.hover(previous);
    await waitFor(() => expect(popup("Previous result")).not.toBeNull());

    await user.unhover(previous);
    await user.hover(next);
    // Well inside the 500ms first-open delay: the group is already warm.
    await waitFor(() => expect(popup("Next result")).not.toBeNull(), {
      timeout: 150,
    });
  });
});

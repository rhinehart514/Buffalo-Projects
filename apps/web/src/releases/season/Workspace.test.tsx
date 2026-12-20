import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { seasonNow } from "./handoff";
import {
  SeasonNavItem,
  SeasonOverlay,
  SeasonPanel,
  SeasonToast,
} from "./Workspace";

describe("the card in the What's new pop-up", () => {
  it("shows what's behind the newest open door, three rows and the rest as a count", () => {
    render(
      <SeasonPanel
        now={seasonNow("2026-12-19")}
        onLater={() => undefined}
        onOpen={() => undefined}
      />,
    );
    expect(screen.getByText("Behind Door 18 · Open now")).toBeInTheDocument();
    expect(
      screen.getByText("Start from a sentence or a repo"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a project →" }),
    ).toHaveAttribute("href", "/projects");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("+ 5 more behind the door")).toBeInTheDocument();
    expect(
      screen.getByText(/Door 21 opens on Mon Dec 21\./u),
    ).toBeInTheDocument();
  });

  it("lists no titles before a door opens", () => {
    render(
      <SeasonPanel
        now={seasonNow("2026-12-17")}
        onLater={() => undefined}
        onOpen={() => undefined}
      />,
    );
    expect(
      screen.getByText("Behind Door 18 · Opens tomorrow"),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("turns to the second card on Next: the line that hands your projects to your agent", () => {
    render(
      <SeasonPanel
        now={seasonNow("2026-12-19")}
        onLater={() => undefined}
        onOpen={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByText("Don’t want to enter all your projects? Me neither."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Bring my projects into Buffalo Projects/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy prompt" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Behind Door 18 · Open now")).toBeInTheDocument();
  });

  it("opens the card from the button and lets it wait with Maybe later", () => {
    const onOpen = vi.fn();
    const onLater = vi.fn();
    render(
      <SeasonPanel
        now={seasonNow("2026-12-19")}
        onLater={onLater}
        onOpen={onOpen}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open the card" }));
    fireEvent.click(screen.getByRole("button", { name: "Maybe later" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onLater).toHaveBeenCalledTimes(1);
  });
});

describe("the card after it folds", () => {
  it("sits in the sidebar with the next door's number", () => {
    render(
      <SeasonNavItem now={seasonNow("2026-12-19")} onOpen={() => undefined} />,
    );
    expect(
      screen.getByRole("button", {
        name: "Season’s Launchings, Door 21 opens Mon Dec 21",
      }),
    ).toBeInTheDocument();
  });

  it("says where it went and reopens", () => {
    const onReopen = vi.fn();
    render(<SeasonToast now={seasonNow("2026-12-19")} onReopen={onReopen} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      /^The card is in your sidebar\s*menu\. Door 21 opens on Mon Dec 21\.Reopen$/u,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(onReopen).toHaveBeenCalledTimes(1);
  });
});

describe("the card over the workspace", () => {
  it("shuts an open door's tag on the first Esc and folds the card on the second", async () => {
    const onFolded = vi.fn();
    render(
      <SeasonOverlay
        today="2026-12-19"
        from={null}
        foldTo={() => null}
        onFolded={onFolded}
      />,
    );
    const card = await screen.findByRole("dialog", {
      name: "Season’s Launchings",
    });
    // The lift has landed.
    fireEvent.animationEnd(card);
    fireEvent.click(screen.getByRole("button", { name: /Open the card/u }));
    fireEvent.click(screen.getByRole("button", { name: /^Door 18,/u }));
    expect(
      screen.getByRole("dialog", { name: /builder release/u }),
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: "Escape",
      });
    });
    expect(
      screen.queryByRole("dialog", { name: /builder release/u }),
    ).not.toBeInTheDocument();
    expect(card).toHaveAttribute("data-phase", "open");

    await act(async () => {
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: "Escape",
      });
    });
    expect(card).toHaveAttribute("data-phase", "folding");
  });

  it("opens the last door onto the pass from Jan 5", async () => {
    render(
      <SeasonOverlay
        today="2027-01-05"
        from={null}
        foldTo={() => null}
        onFolded={vi.fn()}
      />,
    );
    fireEvent.animationEnd(
      await screen.findByRole("dialog", { name: "Season’s Launchings" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Open the card/u }));
    fireEvent.click(screen.getByRole("button", { name: /Jan 5/u }));
    expect(
      screen.getByRole("heading", { name: /early builder/u }),
    ).toBeInTheDocument();
  });
});

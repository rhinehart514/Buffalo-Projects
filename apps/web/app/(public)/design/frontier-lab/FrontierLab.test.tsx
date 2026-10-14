import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { FrontierLab } from "./FrontierLab";

describe("FrontierLab", () => {
  it("moves one selected record and its next action through the study", async () => {
    const user = userEvent.setup();
    render(<FrontierLab />);

    expect(screen.getByRole("heading", { name: "Open Cohort" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Confirm the room/i }));
    expect(
      await screen.findByRole("heading", { name: "469 Franklin" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Operator confirmation pending"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Confirm the operating room" }),
      ).toBeVisible(),
    );
    expect(
      screen.getByRole("link", { name: /Review Space draft/i }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
  });

  it("keeps the selected record stable across the three lenses", async () => {
    const user = userEvent.setup();
    render(<FrontierLab />);

    await user.click(screen.getByRole("button", { name: /Confirm the room/i }));

    await user.click(screen.getByRole("tab", { name: /intelligence/i }));
    expect(
      await screen.findByRole("heading", { name: "Know what changed." }),
    ).toBeInTheDocument();
    // The record card fades in through AnimatePresence; wait for opacity 1.
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "469 Franklin" }),
      ).toBeVisible(),
    );
    expect(
      screen.getByRole("button", { name: /Owner-submitted record/i }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("tab", { name: /^Map$/i }));
    expect(
      await screen.findByRole("heading", { name: "See where it connects." }),
    ).toBeInTheDocument();
    // The record card fades in through AnimatePresence; wait for opacity 1.
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "469 Franklin" }),
      ).toBeVisible(),
    );
    expect(
      screen.getByRole("button", { name: "Space: 469 Franklin" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("offers one working lens control without decorative commands or meters", () => {
    render(<FrontierLab />);

    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Command/i })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(/live records/i)).toBeNull();
    expect(screen.queryByText(/signal confidence/i)).toBeNull();
  });

  it("keeps a selected Organization present when returning to Projects", async () => {
    const user = userEvent.setup();
    render(<FrontierLab />);

    await user.click(screen.getByRole("tab", { name: /intelligence/i }));
    await user.click(
      await screen.findByRole("button", {
        name: /Public organization source/i,
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "The Foundry" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /projects/i }));
    expect(
      await screen.findByRole("button", { name: /The Foundry/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});

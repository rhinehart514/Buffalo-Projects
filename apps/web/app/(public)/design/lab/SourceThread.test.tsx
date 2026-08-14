import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SourceThread } from "./SourceThread";

describe("Source Thread", () => {
  it("reveals facts, inference, unknowns, and source only when requested", async () => {
    const user = userEvent.setup();

    render(
      <SourceThread
        facts="The role is listed in Buffalo and names project coordination."
        inference="A saved Project describes organizing small community work."
        unknowns="Schedule flexibility and experience equivalency are unstated."
        source="Employer careers page · checked August 14"
      />,
    );

    const trigger = screen.getByRole("button", { name: /why shown/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Confirmed facts")).not.toBeInTheDocument();

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Confirmed facts")).toBeVisible();
    expect(screen.getByText("Inference")).toBeVisible();
    expect(screen.getByText("Still unknown")).toBeVisible();
    expect(screen.getByText("Originating source")).toBeVisible();
  });
});

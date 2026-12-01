import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DeadLink } from "../DeadLink";

describe("DeadLink", () => {
  it("says the link doesn't work and offers the way back", () => {
    render(<DeadLink>Ask whoever sent it for a new one.</DeadLink>);

    expect(
      screen.getByRole("heading", { name: "This link doesn’t work." }),
    ).toBeVisible();
    expect(
      screen.getByText("Ask whoever sent it for a new one."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Go to Buffalo Projects" }),
    ).toHaveAttribute("href", "/");
  });
});

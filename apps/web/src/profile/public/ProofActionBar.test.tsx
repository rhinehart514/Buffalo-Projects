import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ProofActionBar } from "@/profile/public/ProofActionBar";

describe("ProofActionBar", () => {
  it("renders the public share actions inside the hero material layer", () => {
    const { container } = render(
      <ProofActionBar
        name="Jordan"
        profileUrl="https://buffaloprojects.com/b/jordan"
        contactLink={null}
        density="hero"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Copy profile link" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show QR code" }),
    ).toBeInTheDocument();
    expect(container.querySelector(".sticky.bottom-4")).toBeInTheDocument();
  }, 30_000);

  it("traps the QR dialog and restores focus when Escape closes it", async () => {
    const user = userEvent.setup();
    render(
      <ProofActionBar
        name="Jordan"
        profileUrl="https://buffaloprojects.com/b/jordan"
        contactLink={null}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Show QR code" });
    await user.click(trigger);
    expect(
      screen.getByRole("dialog", { name: "Share Jordan's profile" }),
    ).toBeVisible();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Share Jordan's profile" }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
